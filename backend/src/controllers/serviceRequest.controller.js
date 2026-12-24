import crypto from "crypto";
import jwt from "jsonwebtoken";
import { redis } from "../config/redis.js";
import ServiceRequest from "../models/serviceRequest.model.js";
import Specialist from "../models/specialist.model.js";
import User from "../models/user.model.js";
import {
  calculateBayesianRating,
  calculateClientTrustScore,
  calculateSpecialistRiskScore,
} from "../services/matching.service.js";
import {
  cancelOfferTimers,
  dispatchToNextCandidate,
} from "../queues/serviceDispatch.queue.js";
import { sendClientAcceptedEmail } from "../services/dispatchEmail.service.js";

const JWT_SECRET = process.env.JWT_SECRET || process.env.SECRET_KEY;
if (!JWT_SECRET || !JWT_SECRET.trim()) {
  throw new Error(
    "Missing required environment variable: JWT_SECRET (or SECRET_KEY)",
  );
}

const IDEMPOTENCY_TTL_SEC = 86400; // 24 hours for completed requests
const IDEMPOTENCY_LOCK_TTL_SEC = 60; // 60 seconds lock while request is in progress

/**
 * Produces a deterministic SHA-256 hash of the request payload fields
 * relevant to idempotency verification.
 */
function computePayloadHash(body) {
  const normalized = {
    dispatchMode: body.dispatchMode || "direct",
    targetSpecialistId: body.targetSpecialistId || null,
    category: body.category || null,
    title: body.title || "",
    description: body.description || "",
    location: body.location || null,
    searchRadiusKm: body.searchRadiusKm ?? 25,
    urgency: body.urgency || "scheduled",
    scheduledDate: body.scheduledDate || null,
    estimatedBudget: body.estimatedBudget ?? null,
    currency: body.currency || "EUR",
  };
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(normalized))
    .digest("hex");
}

/**
 * Helper to apply an acceptance transition cleanly and notify the client.
 */
async function finalizeAcceptance({
  request,
  attempt,
  specialist,
  responseChannel,
}) {
  const now = new Date();
  attempt.outcome = "accepted";
  attempt.respondedAt = now;
  attempt.responseChannel = responseChannel;

  request.status = "accepted";
  request.assignedSpecialist = specialist._id;
  request.currentOfferSpecialist = null;
  request.currentOfferExpiresAt = null;
  request.acceptedAt = now;
  request.scoringSnapshot = {
    ...(request.scoringSnapshot || {}),
    specialistRiskScoreAtAccept: specialist.performanceMetrics?.riskScore ?? 0,
    winningMatchScore: attempt.matchScore ?? 100,
  };

  await request.save();
  await cancelOfferTimers(request._id, attempt.offerTokenJti);

  // Update average response time metric for the specialist
  const responseTimeSec = Math.max(
    1,
    Math.round((now.getTime() - new Date(attempt.offeredAt).getTime()) / 1000),
  );
  const prevAvg =
    specialist.performanceMetrics?.avgResponseTimeSec || responseTimeSec;
  specialist.performanceMetrics.avgResponseTimeSec = Math.round(
    (prevAvg + responseTimeSec) / 2,
  );
  await specialist.save();

  // Notify client with specialist contact details
  const clientUser = await User.findById(request.client).select("email locale");
  if (clientUser?.email) {
    await sendClientAcceptedEmail({
      clientEmail: clientUser.email,
      clientLocale: clientUser.locale,
      serviceRequest: request,
      specialist,
    });
  }

  return request;
}

/**
 * Helper to apply a decline transition and immediately cascade to the next candidate.
 */
async function finalizeDecline({
  request,
  attempt,
  specialist,
  responseChannel,
  declineReasonCode = "other",
  declineReason = "",
  setBusy = false,
}) {
  attempt.outcome = "declined";
  attempt.respondedAt = new Date();
  attempt.responseChannel = responseChannel;
  attempt.declineReasonCode = declineReasonCode;
  if (declineReason) {
    attempt.declineReason = declineReason;
  }

  request.currentOfferSpecialist = null;
  request.currentOfferExpiresAt = null;
  await request.save();

  await cancelOfferTimers(request._id, attempt.offerTokenJti);

  // Optionally switch specialist status to "busy" if they declined from a job site
  if (setBusy) {
    specialist.availability = {
      status: "busy",
      updatedAt: new Date(),
      vacationUntil: null,
    };
    await specialist.save();
  }

  // Immediately cascade to the next eligible specialist without penalizing honest decline
  await dispatchToNextCandidate(request._id);

  return request;
}

/**
 * POST /api/service-requests
 * Creates a new service request (direct or auto_dispatch) with atomic Redis SET NX idempotency.
 */
export async function createServiceRequest(req, res) {
  const clientId = req.user._id || req.user.id;
  const rawKey = req.headers["idempotency-key"] || req.body.idempotencyKey;
  const idempotencyKey =
    typeof rawKey === "string" && rawKey.trim() ? rawKey.trim() : null;

  const cacheKey = idempotencyKey
    ? `idempotency:service_req:${clientId}:${idempotencyKey}`
    : null;
  const payloadHash = cacheKey ? computePayloadHash(req.body) : null;
  let lockAcquired = false;

  try {
    if (cacheKey) {
      const lockValue = JSON.stringify({
        status: "in_progress",
        payloadHash,
        createdAt: Date.now(),
      });

      // Atomic reservation: succeeds only if the key does not currently exist
      const acquired = await redis.set(
        cacheKey,
        lockValue,
        "EX",
        IDEMPOTENCY_LOCK_TTL_SEC,
        "NX",
      );

      if (!acquired) {
        const existingRaw = await redis.get(cacheKey);
        if (existingRaw) {
          let parsed = null;
          try {
            parsed = JSON.parse(existingRaw);
          } catch {
            // Backward compatibility with legacy plain requestId string
            parsed = { status: "completed", requestId: existingRaw };
          }

          if (parsed.payloadHash && parsed.payloadHash !== payloadHash) {
            return res.status(422).json({
              code: "IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_PAYLOAD",
              message:
                "This idempotency key was already used with a different request payload",
            });
          }

          if (parsed.status === "in_progress") {
            return res.status(409).json({
              code: "IDEMPOTENCY_REQUEST_IN_PROGRESS",
              message:
                "A request with this idempotency key is currently being processed",
            });
          }

          if (parsed.requestId) {
            const existing = await ServiceRequest.findById(parsed.requestId);
            if (existing) {
              return res.status(200).json({
                code: "DUPLICATE_REQUEST_PREVENTED",
                message: "Duplicate request prevented by idempotency key",
                serviceRequest: existing,
              });
            }
          }
        }
      } else {
        lockAcquired = true;
      }
    }

    const clientUser = await User.findById(clientId);
    if (!clientUser || clientUser.isGloballyBlocked()) {
      if (lockAcquired && cacheKey) await redis.del(cacheKey);
      return res.status(403).json({
        code: "ACCOUNT_RESTRICTED",
        message: "Your account is restricted from creating service requests",
      });
    }

    const {
      dispatchMode = "direct",
      targetSpecialistId,
      category,
      title,
      description,
      attachments = [],
      clientContact,
      location,
      searchRadiusKm = 25,
      urgency = "scheduled",
      scheduledDate = null,
      estimatedBudget,
      currency = "EUR",
    } = req.body;

    if (!category || !title || !description || !location?.address) {
      if (lockAcquired && cacheKey) await redis.del(cacheKey);
      return res.status(400).json({
        code: "MISSING_REQUIRED_FIELDS",
        message:
          "Category, title, description, and location address are required",
      });
    }

    if (typeof location.lat !== "number" || typeof location.lng !== "number") {
      if (lockAcquired && cacheKey) await redis.del(cacheKey);
      return res.status(400).json({
        code: "INVALID_LOCATION_COORDINATES",
        message:
          "Valid numeric location.lat and location.lng coordinates are required",
      });
    }

    // Validate direct target specialist if dispatchMode === "direct"
    if (dispatchMode === "direct") {
      if (!targetSpecialistId) {
        if (lockAcquired && cacheKey) await redis.del(cacheKey);
        return res.status(400).json({
          code: "TARGET_SPECIALIST_REQUIRED",
          message: "targetSpecialistId is required for direct requests",
        });
      }

      const targetSpec = await Specialist.findById(targetSpecialistId);
      if (!targetSpec || !targetSpec.isActive) {
        if (lockAcquired && cacheKey) await redis.del(cacheKey);
        return res.status(404).json({
          code: "SPECIALIST_NOT_FOUND_OR_INACTIVE",
          message: "Selected specialist was not found or is inactive",
        });
      }

      if (String(targetSpec.author) === String(clientId)) {
        if (lockAcquired && cacheKey) await redis.del(cacheKey);
        return res.status(400).json({
          code: "CANNOT_REQUEST_OWN_PROFILE",
          message: "You cannot create a service request for your own profile",
        });
      }

      const isBlockedBySpec = (targetSpec.blockedUsers || []).some(
        (b) => String(b.user) === String(clientId),
      );
      if (isBlockedBySpec) {
        if (lockAcquired && cacheKey) await redis.del(cacheKey);
        return res.status(403).json({
          code: "SPECIALIST_UNAVAILABLE",
          message: "This specialist is unavailable for your account",
        });
      }
    }

    const clientTrustScore = calculateClientTrustScore(clientUser);

    const serviceRequest = await ServiceRequest.create({
      idempotencyKey: idempotencyKey || undefined,
      client: clientId,
      dispatchMode,
      currentOfferSpecialist:
        dispatchMode === "direct" ? targetSpecialistId : null,
      category,
      title,
      description,
      attachments,
      clientContact: {
        name: clientContact?.name || clientUser.fullName,
        phone: clientContact?.phone || clientUser.phone || "",
        preferredMessenger: clientContact?.preferredMessenger || "phone",
      },
      location,
      searchRadiusKm,
      urgency,
      scheduledDate,
      estimatedBudget,
      currency,
      status: "searching",
      scoringSnapshot: {
        clientTrustScoreAtCreation: clientTrustScore,
      },
    });

    // Mark idempotency key as completed with the created requestId
    if (cacheKey) {
      await redis.set(
        cacheKey,
        JSON.stringify({
          status: "completed",
          requestId: String(serviceRequest._id),
          payloadHash,
        }),
        "EX",
        IDEMPOTENCY_TTL_SEC,
      );
      // Lock has been finalized; do not delete it on any later step
      lockAcquired = false;
    }

    // Update client statistics
    clientUser.clientStats = {
      ...(clientUser.clientStats || {}),
      ordersCreated: (clientUser.clientStats?.ordersCreated || 0) + 1,
      trustScore: clientTrustScore,
    };
    await clientUser.save();

    // Trigger initial dispatch (sends localized offer email + starts BullMQ SLA timers)
    const dispatchResult = await dispatchToNextCandidate(serviceRequest._id);
    const updatedRequest = await ServiceRequest.findById(
      serviceRequest._id,
    ).populate(
      "currentOfferSpecialist",
      "name specialistCode entityType rating",
    );

    return res.status(201).json({
      code: dispatchResult
        ? "SERVICE_REQUEST_CREATED_AND_DISPATCHED"
        : "SERVICE_REQUEST_CREATED_NO_MATCH",
      message: dispatchResult
        ? "Service request created and dispatched"
        : "Service request created, but no available specialists matched criteria",
      serviceRequest: updatedRequest,
    });
  } catch (error) {
    // Release in-progress lock on failure before DB creation
    if (lockAcquired && cacheKey) {
      await redis.del(cacheKey).catch(() => {});
    }

    // Fallback for MongoDB compound unique index violation ({ client, idempotencyKey })
    if (error?.code === 11000 && idempotencyKey) {
      const existing = await ServiceRequest.findOne({
        client: clientId,
        idempotencyKey,
      });
      if (existing) {
        return res.status(200).json({
          code: "DUPLICATE_REQUEST_PREVENTED",
          message: "Duplicate request prevented by idempotency key",
          serviceRequest: existing,
        });
      }
    }

    console.error("createServiceRequest error:", error);
    return res.status(500).json({
      code: "CREATE_SERVICE_REQUEST_ERROR",
      message: "Failed to create service request",
    });
  }
}

/**
 * POST /api/service-requests/quick-respond
 * Handles one-click Accept / Decline Magic Links from email without requiring login.
 */
export async function quickRespondToOffer(req, res) {
  try {
    const {
      token,
      action,
      reason = "other",
      comment = "",
      setBusy = false,
    } = req.body;

    if (!token || !["accept", "decline"].includes(action)) {
      return res.status(400).json({
        code: "INVALID_OFFER_ACTION",
        message:
          "Valid offer token and action ('accept' or 'decline') are required",
      });
    }

    let payload;
    try {
      payload = jwt.verify(token, JWT_SECRET);
    } catch {
      return res.status(401).json({
        code: "OFFER_LINK_EXPIRED",
        message: "This response link has expired or is invalid",
      });
    }

    if (payload.type !== "service_offer_response") {
      return res.status(400).json({
        code: "INVALID_TOKEN_TYPE",
        message: "Invalid token type",
      });
    }

    const request = await ServiceRequest.findById(payload.requestId);
    if (!request) {
      return res.status(404).json({
        code: "SERVICE_REQUEST_NOT_FOUND",
        message: "Service request not found",
      });
    }

    if (request.status !== "searching") {
      return res.status(409).json({
        code: "SERVICE_REQUEST_NOT_SEARCHING",
        message: `This request is already in status '${request.status}'`,
        status: request.status,
      });
    }

    const attempt = request.dispatchHistory.find(
      (item) =>
        item.offerTokenJti === payload.jti &&
        String(item.specialist) === String(payload.specialistId),
    );

    if (!attempt || attempt.outcome !== "pending") {
      return res.status(409).json({
        code: "OFFER_ALREADY_ANSWERED_OR_EXPIRED",
        message: "This offer has already been answered or expired",
      });
    }

    const specialist = await Specialist.findById(payload.specialistId);
    if (!specialist) {
      return res.status(404).json({
        code: "SPECIALIST_NOT_FOUND",
        message: "Specialist profile not found",
      });
    }

    if (action === "accept") {
      const updated = await finalizeAcceptance({
        request,
        attempt,
        specialist,
        responseChannel: "email_magic_link",
      });

      return res.status(200).json({
        code: "OFFER_ACCEPTED",
        message: "Service request accepted! Client contact details unlocked.",
        serviceRequest: updated,
        clientContact: updated.clientContact,
      });
    }

    await finalizeDecline({
      request,
      attempt,
      specialist,
      responseChannel: "email_magic_link",
      declineReasonCode: reason,
      declineReason: comment,
      setBusy: Boolean(setBusy),
    });

    return res.status(200).json({
      code: "OFFER_DECLINED",
      message:
        "Offer declined. The request was immediately forwarded to the next specialist.",
    });
  } catch (error) {
    console.error("quickRespondToOffer error:", error);
    return res.status(500).json({
      code: "QUICK_RESPOND_ERROR",
      message: "Failed to process quick response",
    });
  }
}

/**
 * PATCH /api/service-requests/:id/respond
 * Authenticated cabinet action for specialist/company to accept or decline an active offer.
 */
export async function respondFromCabinet(req, res) {
  try {
    const userId = req.user._id || req.user.id;
    const { id } = req.params;
    const {
      action,
      reason = "other",
      comment = "",
      setBusy = false,
    } = req.body;

    if (!["accept", "decline"].includes(action)) {
      return res.status(400).json({
        code: "INVALID_OFFER_ACTION",
        message: "Action must be 'accept' or 'decline'",
      });
    }

    const request = await ServiceRequest.findById(id);
    if (!request || request.status !== "searching") {
      return res.status(409).json({
        code: "SERVICE_REQUEST_NOT_SEARCHING",
        message: "Service request is not awaiting a response",
      });
    }

    const specialist = await Specialist.findById(
      request.currentOfferSpecialist,
    );
    if (!specialist || String(specialist.author) !== String(userId)) {
      return res.status(403).json({
        code: "FORBIDDEN_OFFER_RESPONSE",
        message: "You are not authorized to respond to this offer",
      });
    }

    const attempt = [...request.dispatchHistory]
      .reverse()
      .find(
        (item) =>
          String(item.specialist) === String(specialist._id) &&
          item.outcome === "pending",
      );

    if (!attempt) {
      return res.status(409).json({
        code: "NO_PENDING_OFFER",
        message: "No pending offer found",
      });
    }

    if (action === "accept") {
      const updated = await finalizeAcceptance({
        request,
        attempt,
        specialist,
        responseChannel: "web_cabinet",
      });
      return res.status(200).json({
        code: "OFFER_ACCEPTED",
        message: "Request accepted",
        serviceRequest: updated,
      });
    }

    await finalizeDecline({
      request,
      attempt,
      specialist,
      responseChannel: "web_cabinet",
      declineReasonCode: reason,
      declineReason: comment,
      setBusy: Boolean(setBusy),
    });

    return res.status(200).json({
      code: "OFFER_DECLINED",
      message: "Request declined and reassigned",
    });
  } catch (error) {
    console.error("respondFromCabinet error:", error);
    return res.status(500).json({
      code: "RESPOND_ERROR",
      message: "Failed to respond to request",
    });
  }
}

/**
 * GET /api/service-requests/my
 * Returns service requests for the user both as a client and as a specialist.
 */
export async function getMyServiceRequests(req, res) {
  try {
    const userId = req.user._id || req.user.id;
    const ownedSpecialists = await Specialist.find({ author: userId }).select(
      "_id specialistCode name availability",
    );
    const specialistIds = ownedSpecialists.map((s) => s._id);
    const specialistIdStrings = new Set(specialistIds.map((id) => String(id)));

    const [asClientRaw, asSpecialistRaw] = await Promise.all([
      ServiceRequest.find({ client: userId })
        .sort({ createdAt: -1 })
        .populate(
          "assignedSpecialist currentOfferSpecialist",
          "name specialistCode entityType phone email rating imageUrl",
        )
        .populate(
          "dispatchHistory.specialist",
          "name specialistCode entityType",
        ),
      specialistIds.length > 0
        ? ServiceRequest.find({
            $or: [
              { assignedSpecialist: { $in: specialistIds } },
              { currentOfferSpecialist: { $in: specialistIds } },
              { "dispatchHistory.specialist": { $in: specialistIds } },
            ],
          })
            .sort({ createdAt: -1 })
            .populate("client", "firstName lastName avatarUrl")
        : [],
    ]);

    const asClient = asClientRaw.map((doc) => {
      const obj = doc.toObject();
      const canSeeSpecialistContacts = [
        "accepted",
        "in_progress",
        "completed",
      ].includes(obj.status);

      if (!canSeeSpecialistContacts && obj.assignedSpecialist) {
        delete obj.assignedSpecialist.phone;
        delete obj.assignedSpecialist.email;
      }
      if (obj.currentOfferSpecialist) {
        delete obj.currentOfferSpecialist.phone;
        delete obj.currentOfferSpecialist.email;
      }
      return obj;
    });

    const asSpecialist = asSpecialistRaw.map((doc) => {
      const obj = doc.toObject();

      const isAssignedToMe =
        obj.assignedSpecialist &&
        specialistIdStrings.has(String(obj.assignedSpecialist)) &&
        ["accepted", "in_progress", "completed"].includes(obj.status);

      const isPendingForMe =
        obj.status === "searching" &&
        obj.currentOfferSpecialist &&
        specialistIdStrings.has(String(obj.currentOfferSpecialist));

      const myAttempts = (obj.dispatchHistory || []).filter((item) =>
        specialistIdStrings.has(String(item.specialist)),
      );
      const lastAttempt = myAttempts[myAttempts.length - 1];

      let myOutcome = "declined";
      if (isAssignedToMe) {
        myOutcome = obj.status === "completed" ? "completed" : "accepted";
      } else if (isPendingForMe) {
        myOutcome = "pending";
      } else if (lastAttempt?.outcome) {
        myOutcome = lastAttempt.outcome;
      }

      if (!isAssignedToMe) {
        delete obj.clientContact;
        if (obj.client) {
          obj.client = {
            firstName: obj.client.firstName || "Client",
          };
        }
      }

      delete obj.dispatchHistory;

      return {
        ...obj,
        myOutcome,
        myAttemptMeta: lastAttempt
          ? {
              offeredAt: lastAttempt.offeredAt,
              respondedAt: lastAttempt.respondedAt,
              expiresAt: lastAttempt.expiresAt,
              distanceKm: lastAttempt.distanceKm,
              declineReasonCode: lastAttempt.declineReasonCode,
            }
          : null,
      };
    });

    return res.status(200).json({
      specialistProfiles: ownedSpecialists,
      asClient,
      asSpecialist,
    });
  } catch (error) {
    console.error("getMyServiceRequests error:", error);
    return res.status(500).json({
      code: "FETCH_SERVICE_REQUESTS_ERROR",
      message: "Failed to fetch service requests",
    });
  }
}

/**
 * PATCH /api/service-requests/:id/complete
 * Marks an accepted/in_progress request as completed and updates metrics.
 */
export async function completeServiceRequest(req, res) {
  try {
    const userId = req.user._id || req.user.id;
    const { id } = req.params;
    const { agreedPrice } = req.body;

    const request = await ServiceRequest.findById(id);
    if (!request) {
      return res.status(404).json({
        code: "SERVICE_REQUEST_NOT_FOUND",
        message: "Service request not found",
      });
    }

    const specialist = await Specialist.findById(request.assignedSpecialist);
    const isClient = String(request.client) === String(userId);
    const isSpecialist =
      specialist && String(specialist.author) === String(userId);

    if (!isClient && !isSpecialist) {
      return res.status(403).json({
        code: "ACCESS_DENIED",
        message: "Access denied",
      });
    }

    if (!["accepted", "in_progress"].includes(request.status)) {
      return res.status(409).json({
        code: "INVALID_STATUS_TRANSITION",
        message: `Cannot complete request in status '${request.status}'`,
      });
    }

    request.status = "completed";
    request.completedAt = new Date();
    if (typeof agreedPrice === "number" && agreedPrice >= 0) {
      request.agreedPrice = agreedPrice;
    }
    await request.save();

    if (specialist) {
      specialist.performanceMetrics.completedOrders =
        (specialist.performanceMetrics.completedOrders || 0) + 1;
      specialist.performanceMetrics.riskScore = calculateSpecialistRiskScore(
        specialist.performanceMetrics,
      );
      await specialist.save();
    }

    const clientUser = await User.findById(request.client);
    if (clientUser) {
      clientUser.clientStats.ordersCompleted =
        (clientUser.clientStats?.ordersCompleted || 0) + 1;
      clientUser.clientStats.trustScore = calculateClientTrustScore(clientUser);
      await clientUser.save();
    }

    return res.status(200).json({
      code: "SERVICE_REQUEST_COMPLETED",
      message: "Service request marked as completed",
      serviceRequest: request,
    });
  } catch (error) {
    console.error("completeServiceRequest error:", error);
    return res.status(500).json({
      code: "COMPLETE_REQUEST_ERROR",
      message: "Failed to complete request",
    });
  }
}

/**
 * POST /api/service-requests/:id/review
 * Submits a client review after completion and recalculates Bayesian Rating.
 */
export async function submitServiceReview(req, res) {
  try {
    const userId = req.user._id || req.user.id;
    const { id } = req.params;
    const { rating, comment = "" } = req.body;

    if (typeof rating !== "number" || rating < 1 || rating > 5) {
      return res.status(400).json({
        code: "INVALID_RATING",
        message: "Rating must be a number between 1 and 5",
      });
    }

    const request = await ServiceRequest.findById(id);
    if (!request || String(request.client) !== String(userId)) {
      return res.status(403).json({
        code: "FORBIDDEN_REVIEW",
        message: "Not authorized to review this request",
      });
    }

    if (request.status !== "completed") {
      return res.status(400).json({
        code: "REQUEST_NOT_COMPLETED",
        message: "Reviews can only be submitted for completed requests",
      });
    }

    if (request.review?.rating) {
      return res.status(409).json({
        code: "REVIEW_ALREADY_EXISTS",
        message: "Review has already been submitted for this request",
      });
    }

    request.review = {
      rating,
      comment,
      createdAt: new Date(),
    };
    await request.save();

    const specialist = await Specialist.findById(request.assignedSpecialist);
    if (specialist) {
      const prevCount = specialist.reviewsCount || 0;
      const prevRating = specialist.rating || 0;
      const newCount = prevCount + 1;
      const newAvg = Number(
        ((prevRating * prevCount + rating) / newCount).toFixed(2),
      );

      specialist.reviewsCount = newCount;
      specialist.rating = newAvg;
      specialist.bayesianScore = calculateBayesianRating(newAvg, newCount);
      await specialist.save();
    }

    return res.status(200).json({
      code: "REVIEW_SUBMITTED",
      message: "Review submitted and specialist Bayesian score updated",
      serviceRequest: request,
    });
  } catch (error) {
    console.error("submitServiceReview error:", error);
    return res.status(500).json({
      code: "SUBMIT_REVIEW_ERROR",
      message: "Failed to submit review",
    });
  }
}

/**
 * PATCH /api/service-requests/specialist/availability
 * Quick toggle for specialist availability ("available" | "busy" | "vacation" | "offline").
 */
export async function updateAvailabilityStatus(req, res) {
  try {
    const userId = req.user._id || req.user.id;
    const { specialistId, status, vacationUntil = null } = req.body;

    if (!["available", "busy", "vacation", "offline"].includes(status)) {
      return res.status(400).json({
        code: "INVALID_AVAILABILITY_STATUS",
        message: "Invalid availability status",
      });
    }

    const query = specialistId
      ? { _id: specialistId, author: userId }
      : { author: userId };

    const specialist = await Specialist.findOne(query);
    if (!specialist) {
      return res.status(404).json({
        code: "SPECIALIST_NOT_FOUND",
        message: "Specialist profile not found",
      });
    }

    specialist.availability = {
      status,
      updatedAt: new Date(),
      vacationUntil: status === "vacation" ? vacationUntil : null,
    };
    await specialist.save();

    return res.status(200).json({
      code: "AVAILABILITY_UPDATED",
      message: `Availability updated to '${status}'`,
      availability: specialist.availability,
    });
  } catch (error) {
    console.error("updateAvailabilityStatus error:", error);
    return res.status(500).json({
      code: "UPDATE_AVAILABILITY_ERROR",
      message: "Failed to update availability",
    });
  }
}

/**
 * POST /api/service-requests/blacklist
 * Adds or removes a user/specialist in personal mutual blacklists.
 */
export async function toggleBlacklistEntry(req, res) {
  try {
    const userId = req.user._id || req.user.id;
    const { targetType, targetId, action = "block", reason = "" } = req.body;

    if (
      !["specialist", "user"].includes(targetType) ||
      !["block", "unblock"].includes(action) ||
      !targetId
    ) {
      return res.status(400).json({
        code: "INVALID_BLACKLIST_PARAMS",
        message:
          "Provide targetType ('specialist'|'user'), targetId, and action ('block'|'unblock')",
      });
    }

    if (targetType === "specialist") {
      const update =
        action === "block"
          ? {
              $addToSet: {
                blockedSpecialists: {
                  specialist: targetId,
                  reason,
                  blockedAt: new Date(),
                },
              },
            }
          : {
              $pull: { blockedSpecialists: { specialist: targetId } },
            };

      await User.findByIdAndUpdate(userId, update);
      return res.status(200).json({
        code:
          action === "block"
            ? "SPECIALIST_BLACKLISTED"
            : "SPECIALIST_UNBLACKLISTED",
        message: `Specialist ${action === "block" ? "added to" : "removed from"} your blacklist`,
      });
    }

    const specialist = await Specialist.findOne({ author: userId });
    if (!specialist) {
      return res.status(404).json({
        code: "SPECIALIST_NOT_FOUND",
        message: "Specialist profile not found",
      });
    }

    if (action === "block") {
      const exists = specialist.blockedUsers.some(
        (b) => String(b.user) === String(targetId),
      );
      if (!exists) {
        specialist.blockedUsers.push({
          user: targetId,
          reason,
          blockedAt: new Date(),
        });
      }
    } else {
      specialist.blockedUsers = specialist.blockedUsers.filter(
        (b) => String(b.user) !== String(targetId),
      );
    }

    await specialist.save();
    return res.status(200).json({
      code: action === "block" ? "CLIENT_BLACKLISTED" : "CLIENT_UNBLACKLISTED",
      message: `Client ${action === "block" ? "added to" : "removed from"} your blacklist`,
    });
  } catch (error) {
    console.error("toggleBlacklistEntry error:", error);
    return res.status(500).json({
      code: "BLACKLIST_UPDATE_ERROR",
      message: "Failed to update blacklist",
    });
  }
}

/**
 * GET /api/service-requests/specialist/:specialistId/reviews
 * Returns public completed reviews for a specialist profile page.
 */
export async function getSpecialistReviews(req, res) {
  try {
    const { specialistId } = req.params;

    const completedWithReviews = await ServiceRequest.find({
      assignedSpecialist: specialistId,
      status: "completed",
      "review.rating": { $exists: true, $ne: null },
    })
      .sort({ "review.createdAt": -1 })
      .limit(20)
      .select("title review completedAt client")
      .populate("client", "firstName lastName");

    const reviews = completedWithReviews.map((item) => ({
      id: item._id,
      taskTitle: item.title,
      rating: item.review.rating,
      comment: item.review.comment || "",
      createdAt: item.review.createdAt || item.completedAt,
      authorName: item.client?.firstName
        ? `${item.client.firstName} ${item.client.lastName ? item.client.lastName[0] + "." : ""}`.trim()
        : "Verified Client",
    }));

    return res.status(200).json({ reviews });
  } catch (error) {
    console.error("getSpecialistReviews error:", error);
    return res.status(500).json({
      code: "LOAD_REVIEWS_ERROR",
      message: "Failed to load reviews",
    });
  }
}
