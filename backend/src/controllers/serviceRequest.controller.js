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

const JWT_SECRET = process.env.JWT_SECRET || "uaway-dispatch-secret";
const IDEMPOTENCY_TTL_SEC = 86400; // 24 hours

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
 * Creates a new service request (direct or auto_dispatch) with Redis idempotency protection.
 */
export async function createServiceRequest(req, res) {
  try {
    const clientId = req.user._id || req.user.id;
    const idempotencyKey =
      req.headers["idempotency-key"] || req.body.idempotencyKey;

    if (idempotencyKey) {
      const cacheKey = `idempotency:service_req:${clientId}:${idempotencyKey}`;
      const cachedRequestId = await redis.get(cacheKey);
      if (cachedRequestId) {
        const existing = await ServiceRequest.findById(cachedRequestId);
        if (existing) {
          return res.status(200).json({
            message: "Duplicate request prevented by idempotency key",
            serviceRequest: existing,
          });
        }
      }
    }

    const clientUser = await User.findById(clientId);
    if (!clientUser || clientUser.isGloballyBlocked()) {
      return res.status(403).json({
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
      return res.status(400).json({
        message:
          "Category, title, description, and location address are required",
      });
    }

    if (typeof location.lat !== "number" || typeof location.lng !== "number") {
      return res.status(400).json({
        message:
          "Valid numeric location.lat and location.lng coordinates are required",
      });
    }

    // Validate direct target specialist if dispatchMode === "direct"
    if (dispatchMode === "direct") {
      if (!targetSpecialistId) {
        return res.status(400).json({
          message: "targetSpecialistId is required for direct requests",
        });
      }

      const targetSpec = await Specialist.findById(targetSpecialistId);
      if (!targetSpec || !targetSpec.isActive) {
        return res.status(404).json({
          message: "Selected specialist was not found or is inactive",
        });
      }

      if (String(targetSpec.author) === String(clientId)) {
        return res.status(400).json({
          message: "You cannot create a service request for your own profile",
        });
      }

      const isBlockedBySpec = (targetSpec.blockedUsers || []).some(
        (b) => String(b.user) === String(clientId),
      );
      if (isBlockedBySpec) {
        return res.status(403).json({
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

    // Update client statistics
    clientUser.clientStats = {
      ...(clientUser.clientStats || {}),
      ordersCreated: (clientUser.clientStats?.ordersCreated || 0) + 1,
      trustScore: clientTrustScore,
    };
    await clientUser.save();

    if (idempotencyKey) {
      const cacheKey = `idempotency:service_req:${clientId}:${idempotencyKey}`;
      await redis.set(
        cacheKey,
        String(serviceRequest._id),
        "EX",
        IDEMPOTENCY_TTL_SEC,
      );
    }

    // Trigger initial dispatch (sends localized offer email + starts BullMQ SLA timers)
    const dispatchResult = await dispatchToNextCandidate(serviceRequest._id);
    const updatedRequest = await ServiceRequest.findById(
      serviceRequest._id,
    ).populate(
      "currentOfferSpecialist",
      "name specialistCode entityType rating",
    );

    return res.status(201).json({
      message: dispatchResult
        ? "Service request created and dispatched"
        : "Service request created, but no available specialists matched criteria",
      serviceRequest: updatedRequest,
    });
  } catch (error) {
    console.error("createServiceRequest error:", error);
    return res.status(500).json({
      message: "Failed to create service request",
      error: error.message,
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
        message:
          "Valid offer token and action ('accept' or 'decline') are required",
      });
    }

    let payload;
    try {
      payload = jwt.verify(token, JWT_SECRET);
    } catch {
      return res.status(401).json({
        message: "This response link has expired or is invalid",
      });
    }

    if (payload.type !== "service_offer_response") {
      return res.status(400).json({ message: "Invalid token type" });
    }

    const request = await ServiceRequest.findById(payload.requestId);
    if (!request) {
      return res.status(404).json({ message: "Service request not found" });
    }

    if (request.status !== "searching") {
      return res.status(409).json({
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
        message: "This offer has already been answered or expired",
      });
    }

    const specialist = await Specialist.findById(payload.specialistId);
    if (!specialist) {
      return res.status(404).json({ message: "Specialist profile not found" });
    }

    if (action === "accept") {
      const updated = await finalizeAcceptance({
        request,
        attempt,
        specialist,
        responseChannel: "email_magic_link",
      });

      return res.status(200).json({
        message: "Service request accepted! Client contact details unlocked.",
        serviceRequest: updated,
        clientContact: updated.clientContact,
      });
    }

    // action === "decline"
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
      message:
        "Offer declined. The request was immediately forwarded to the next specialist.",
    });
  } catch (error) {
    console.error("quickRespondToOffer error:", error);
    return res.status(500).json({
      message: "Failed to process quick response",
      error: error.message,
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
        message: "Action must be 'accept' or 'decline'",
      });
    }

    const request = await ServiceRequest.findById(id);
    if (!request || request.status !== "searching") {
      return res.status(409).json({
        message: "Service request is not awaiting a response",
      });
    }

    const specialist = await Specialist.findById(
      request.currentOfferSpecialist,
    );
    if (!specialist || String(specialist.author) !== String(userId)) {
      return res.status(403).json({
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
      return res.status(409).json({ message: "No pending offer found" });
    }

    if (action === "accept") {
      const updated = await finalizeAcceptance({
        request,
        attempt,
        specialist,
        responseChannel: "web_cabinet",
      });
      return res.status(200).json({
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
      message: "Request declined and reassigned",
    });
  } catch (error) {
    console.error("respondFromCabinet error:", error);
    return res.status(500).json({ message: "Failed to respond to request" });
  }
}

/**
 * GET /api/service-requests/my
 * Returns service requests for the user both as a client (with full status & history)
 * and as a specialist (accepted with contacts + declined/expired without contacts).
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

    // 1. Format client orders: mask specialist contacts until status is accepted/in_progress/completed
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

    // 2. Format specialist incoming & historical orders:
    // Reveal clientContact ONLY if this specialist is the assignedSpecialist (accepted/in_progress/completed).
    // Hide clientContact completely for pending, declined, expired, or reassigned orders.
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

      // Find this specialist's last attempt in dispatchHistory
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
        myOutcome = lastAttempt.outcome; // "declined" | "expired"
      }

      // Strictly strip client contact details unless accepted by this specialist
      if (!isAssignedToMe) {
        delete obj.clientContact;
        if (obj.client) {
          obj.client = {
            firstName: obj.client.firstName || "Client",
          };
        }
      }

      // Do not expose internal dispatch history of other competitors to the specialist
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
    return res
      .status(500)
      .json({ message: "Failed to fetch service requests" });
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
      return res.status(404).json({ message: "Service request not found" });
    }

    const specialist = await Specialist.findById(request.assignedSpecialist);
    const isClient = String(request.client) === String(userId);
    const isSpecialist =
      specialist && String(specialist.author) === String(userId);

    if (!isClient && !isSpecialist) {
      return res.status(403).json({ message: "Access denied" });
    }

    if (!["accepted", "in_progress"].includes(request.status)) {
      return res.status(409).json({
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
      message: "Service request marked as completed",
      serviceRequest: request,
    });
  } catch (error) {
    console.error("completeServiceRequest error:", error);
    return res.status(500).json({ message: "Failed to complete request" });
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
        message: "Rating must be a number between 1 and 5",
      });
    }

    const request = await ServiceRequest.findById(id);
    if (!request || String(request.client) !== String(userId)) {
      return res
        .status(403)
        .json({ message: "Not authorized to review this request" });
    }

    if (request.status !== "completed") {
      return res.status(400).json({
        message: "Reviews can only be submitted for completed requests",
      });
    }

    if (request.review?.rating) {
      return res.status(409).json({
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
      message: "Review submitted and specialist Bayesian score updated",
      serviceRequest: request,
    });
  } catch (error) {
    console.error("submitServiceReview error:", error);
    return res.status(500).json({ message: "Failed to submit review" });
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
      return res.status(400).json({ message: "Invalid availability status" });
    }

    const query = specialistId
      ? { _id: specialistId, author: userId }
      : { author: userId };

    const specialist = await Specialist.findOne(query);
    if (!specialist) {
      return res.status(404).json({ message: "Specialist profile not found" });
    }

    specialist.availability = {
      status,
      updatedAt: new Date(),
      vacationUntil: status === "vacation" ? vacationUntil : null,
    };
    await specialist.save();

    return res.status(200).json({
      message: `Availability updated to '${status}'`,
      availability: specialist.availability,
    });
  } catch (error) {
    console.error("updateAvailabilityStatus error:", error);
    return res.status(500).json({ message: "Failed to update availability" });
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
        message:
          "Provide targetType ('specialist'|'user'), targetId, and action ('block'|'unblock')",
      });
    }

    if (targetType === "specialist") {
      // Client blocks/unblocks a specialist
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
        message: `Specialist ${action === "block" ? "added to" : "removed from"} your blacklist`,
      });
    }

    // Specialist blocks/unblocks a client user
    const specialist = await Specialist.findOne({ author: userId });
    if (!specialist) {
      return res.status(404).json({ message: "Specialist profile not found" });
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
      message: `Client ${action === "block" ? "added to" : "removed from"} your blacklist`,
    });
  } catch (error) {
    console.error("toggleBlacklistEntry error:", error);
    return res.status(500).json({ message: "Failed to update blacklist" });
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
    return res.status(500).json({ message: "Failed to load reviews" });
  }
}
