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
} from "./matching.service.js";
import { cancelOfferTimers } from "../queues/serviceDispatch.queue.js";
import { sendClientAcceptedEmail } from "./dispatchEmail.service.js";
import {
  deriveDispatchStatus,
  toSpecialistRequestDTO,
} from "../helper/serviceRequestSerializer.js";
import mongoose from "mongoose";
import { createDispatchEvent, triggerDispatch } from "./outbox.service.js";

const JWT_SECRET = process.env.JWT_SECRET || process.env.SECRET_KEY;
if (!JWT_SECRET || !JWT_SECRET.trim()) {
  throw new Error(
    "Missing required environment variable: JWT_SECRET (or SECRET_KEY)",
  );
}

const IDEMPOTENCY_TTL_SEC = 86400; // 24 hours for completed requests
const IDEMPOTENCY_LOCK_TTL_SEC = 60; // 60 seconds lock while request is in progress

export class ServiceError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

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
 * Atomically accepts a pending offer and updates status & scoring snapshot.
 * Throws 409 Conflict if the offer was already answered, cancelled, or expired.
 */
export async function acceptOfferAtomically({
  requestId,
  specialist,
  attempt,
  offerTokenJti = null,
  responseChannel,
}) {
  const now = new Date();
  const attemptMatch = {
    specialist: specialist._id,
    outcome: "pending",
    ...(offerTokenJti && { offerTokenJti }),
  };

  const updated = await ServiceRequest.findOneAndUpdate(
    {
      _id: requestId,
      status: "searching",
      currentOfferSpecialist: specialist._id,
      $or: [
        { currentOfferExpiresAt: null },
        { currentOfferExpiresAt: { $gt: now } },
      ],
      dispatchHistory: { $elemMatch: attemptMatch },
    },
    {
      $set: {
        status: "accepted",
        assignedSpecialist: specialist._id,
        currentOfferSpecialist: null,
        currentOfferExpiresAt: null,
        acceptedAt: now,
        dispatchStatus: "DISPATCHED",
        dispatchFailedAt: null,
        dispatchFailureCode: null,
        activeDispatchEventId: null,
        "scoringSnapshot.specialistRiskScoreAtAccept":
          specialist.performanceMetrics?.riskScore ?? 0,
        "scoringSnapshot.winningMatchScore": attempt?.matchScore ?? 100,
        "dispatchHistory.$.outcome": "accepted",
        "dispatchHistory.$.respondedAt": now,
        "dispatchHistory.$.responseChannel": responseChannel,
      },
    },
    { new: true },
  );

  if (!updated) {
    throw new ServiceError(
      409,
      "OFFER_ALREADY_ANSWERED_OR_EXPIRED",
      "This offer has already been answered, cancelled, or expired",
    );
  }

  return { updated, now };
}

/**
 * Runs post-acceptance side effects after the atomic state transition succeeds.
 */
export async function handleAcceptedSideEffects({
  updatedRequest,
  attempt,
  specialist,
  offerTokenJti,
  acceptedAt,
}) {
  await cancelOfferTimers(updatedRequest._id, offerTokenJti);

  const offeredAtMs = new Date(attempt.offeredAt).getTime();
  const responseTimeSec = Math.max(
    1,
    Math.round((acceptedAt.getTime() - offeredAtMs) / 1000),
  );
  const prevAvg =
    specialist.performanceMetrics?.avgResponseTimeSec || responseTimeSec;
  specialist.performanceMetrics.avgResponseTimeSec = Math.round(
    (prevAvg + responseTimeSec) / 2,
  );
  await specialist.save();

  const clientUser = await User.findById(updatedRequest.client).select(
    "email locale",
  );
  if (clientUser?.email) {
    await sendClientAcceptedEmail({
      clientEmail: clientUser.email,
      clientLocale: clientUser.locale,
      serviceRequest: updatedRequest,
      specialist,
    });
  }
}

/**
 * Atomically declines a pending offer.
 * Throws 409 Conflict if the offer was already answered, cancelled, or expired.
 */
async function declineOfferAtomically({
  requestId,
  specialistId,
  offerTokenJti = null,
  responseChannel,
  declineReasonCode = "other",
  declineReason = "",
  session = null,
}) {
  const now = new Date();
  const attemptMatch = {
    specialist: specialistId,
    outcome: "pending",
    ...(offerTokenJti && { offerTokenJti }),
  };

  const setFields = {
    currentOfferSpecialist: null,
    currentOfferExpiresAt: null,
    "dispatchHistory.$.outcome": "declined",
    "dispatchHistory.$.respondedAt": now,
    "dispatchHistory.$.responseChannel": responseChannel,
    "dispatchHistory.$.declineReasonCode": declineReasonCode,
  };

  if (declineReason) {
    setFields["dispatchHistory.$.declineReason"] = declineReason;
  }

  const options = session ? { new: true, session } : { new: true };

  const updated = await ServiceRequest.findOneAndUpdate(
    {
      _id: requestId,
      status: "searching",
      currentOfferSpecialist: specialistId,
      $or: [
        { currentOfferExpiresAt: null },
        { currentOfferExpiresAt: { $gt: now } },
      ],
      dispatchHistory: { $elemMatch: attemptMatch },
    },
    { $set: setFields },
    options,
  );

  if (!updated) {
    throw new ServiceError(
      409,
      "OFFER_ALREADY_ANSWERED_OR_EXPIRED",
      "This offer has already been answered, cancelled, or expired",
    );
  }

  return updated;
}

/**
 * Atomically declines a pending offer and enqueues the next dispatch OutboxEvent
 * in a single MongoDB transaction.
 */
async function declineAndEnqueueNextDispatch({
  requestId,
  specialist,
  offerTokenJti,
  responseChannel,
  declineReasonCode,
  declineReason,
  setBusy,
}) {
  const session = await mongoose.startSession();
  let updated;
  let dispatchOutbox;

  try {
    session.startTransaction();

    updated = await declineOfferAtomically({
      requestId,
      specialistId: specialist._id,
      offerTokenJti,
      responseChannel,
      declineReasonCode,
      declineReason,
      session,
    });

    dispatchOutbox = await createDispatchEvent(updated._id, session);

    await session.commitTransaction();
  } catch (txError) {
    await session.abortTransaction();
    throw txError;
  } finally {
    session.endSession();
  }

  await cancelOfferTimers(updated._id, offerTokenJti);

  if (setBusy) {
    specialist.availability = {
      status: "busy",
      updatedAt: new Date(),
      vacationUntil: null,
    };
    await specialist.save();
  }

  await triggerDispatch(dispatchOutbox._id);

  return updated;
}

export async function createServiceRequestService({
  clientId,
  body,
  rawIdempotencyKey,
}) {
  const idempotencyKey =
    typeof rawIdempotencyKey === "string" && rawIdempotencyKey.trim()
      ? rawIdempotencyKey.trim()
      : null;

  const cacheKey = idempotencyKey
    ? `idempotency:service_req:${clientId}:${idempotencyKey}`
    : null;
  const payloadHash = cacheKey ? computePayloadHash(body) : null;
  let lockAcquired = false;

  try {
    if (cacheKey) {
      const lockValue = JSON.stringify({
        status: "in_progress",
        payloadHash,
        createdAt: Date.now(),
      });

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
            parsed = { status: "completed", requestId: existingRaw };
          }

          if (parsed.payloadHash && parsed.payloadHash !== payloadHash) {
            throw new ServiceError(
              422,
              "IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_PAYLOAD",
              "This idempotency key was already used with a different request payload",
            );
          }

          if (parsed.status === "in_progress") {
            throw new ServiceError(
              409,
              "IDEMPOTENCY_REQUEST_IN_PROGRESS",
              "A request with this idempotency key is currently being processed",
            );
          }

          if (parsed.requestId) {
            const existing = await ServiceRequest.findById(parsed.requestId);
            if (existing) {
              return {
                status: 200,
                payload: {
                  code: "DUPLICATE_REQUEST_PREVENTED",
                  message: "Duplicate request prevented by idempotency key",
                  serviceRequest: existing,
                },
              };
            }
          }
        }
      } else {
        lockAcquired = true;
      }
    }

    const clientUser = await User.findById(clientId);
    if (!clientUser || clientUser.isGloballyBlocked()) {
      throw new ServiceError(
        403,
        "ACCOUNT_RESTRICTED",
        "Your account is restricted from creating service requests",
      );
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
    } = body;

    if (!category || !title || !description || !location?.address) {
      throw new ServiceError(
        400,
        "MISSING_REQUIRED_FIELDS",
        "Category, title, description, and location address are required",
      );
    }

    if (typeof location.lat !== "number" || typeof location.lng !== "number") {
      throw new ServiceError(
        400,
        "INVALID_LOCATION_COORDINATES",
        "Valid numeric location.lat and location.lng coordinates are required",
      );
    }

    if (dispatchMode === "direct") {
      if (!targetSpecialistId) {
        throw new ServiceError(
          400,
          "TARGET_SPECIALIST_REQUIRED",
          "targetSpecialistId is required for direct requests",
        );
      }

      const targetSpec = await Specialist.findById(targetSpecialistId);
      if (!targetSpec || !targetSpec.isActive) {
        throw new ServiceError(
          404,
          "SPECIALIST_NOT_FOUND_OR_INACTIVE",
          "Selected specialist was not found or is inactive",
        );
      }

      if (String(targetSpec.author) === String(clientId)) {
        throw new ServiceError(
          400,
          "CANNOT_REQUEST_OWN_PROFILE",
          "You cannot create a service request for your own profile",
        );
      }

      const isBlockedBySpec = (targetSpec.blockedUsers || []).some(
        (b) => String(b.user) === String(clientId),
      );
      if (isBlockedBySpec) {
        throw new ServiceError(
          403,
          "SPECIALIST_UNAVAILABLE",
          "This specialist is unavailable for your account",
        );
      }
    }

    const clientTrustScore = calculateClientTrustScore(clientUser);

    const session = await mongoose.startSession();
    let serviceRequest;
    let outboxEvent;

    try {
      session.startTransaction();

      const [createdRequest] = await ServiceRequest.create(
        [
          {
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
          },
        ],
        { session },
      );

      const createdOutbox = await createDispatchEvent(
        createdRequest._id,
        session,
      );

      clientUser.clientStats = {
        ...(clientUser.clientStats || {}),
        ordersCreated: (clientUser.clientStats?.ordersCreated || 0) + 1,
        trustScore: clientTrustScore,
      };
      await clientUser.save({ session });

      await session.commitTransaction();
      serviceRequest = createdRequest;
      outboxEvent = createdOutbox;
    } catch (txError) {
      await session.abortTransaction();
      throw txError;
    } finally {
      session.endSession();
    }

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
      lockAcquired = false;
    }

    // Trigger immediate dispatch through the shared Outbox claim mechanism
    let dispatchStatus = "PENDING_RETRY";
    const outboxResult = await triggerDispatch(outboxEvent._id);

    if (outboxResult?.ok) {
      const latestStatus = outboxResult.dispatchResult?.status;
      if (
        latestStatus === "DISPATCHED" ||
        latestStatus === "ALREADY_DISPATCHED"
      ) {
        dispatchStatus = "DISPATCHED";
      } else if (latestStatus === "NO_MATCH") {
        dispatchStatus = "NO_MATCH";
      } else {
        dispatchStatus = "PENDING_RETRY";
      }
    } else {
      dispatchStatus = "PENDING_RETRY";
    }

    const updatedRequest = await ServiceRequest.findById(
      serviceRequest._id,
    ).populate(
      "currentOfferSpecialist",
      "name specialistCode entityType rating",
    );

    const responseMeta = {
      DISPATCHED: {
        code: "SERVICE_REQUEST_CREATED_AND_DISPATCHED",
        message: "Service request created and dispatched",
      },
      PENDING_RETRY: {
        code: "SERVICE_REQUEST_CREATED_PENDING_RETRY",
        message: "Service request created and queued for specialist search",
      },
      NO_MATCH: {
        code: "SERVICE_REQUEST_CREATED_NO_MATCH",
        message:
          "Service request created, but no available specialists matched criteria",
      },
    }[dispatchStatus];

    return {
      status: 201,
      payload: {
        ...responseMeta,
        serviceRequest: updatedRequest,
      },
    };
  } catch (error) {
    if (lockAcquired && cacheKey) {
      await redis.del(cacheKey).catch(() => {});
    }

    if (error?.code === 11000 && idempotencyKey) {
      const existing = await ServiceRequest.findOne({
        client: clientId,
        idempotencyKey,
      });
      if (existing) {
        return {
          status: 200,
          payload: {
            code: "DUPLICATE_REQUEST_PREVENTED",
            message: "Duplicate request prevented by idempotency key",
            serviceRequest: existing,
          },
        };
      }
    }

    throw error;
  }
}

export async function quickRespondToOfferService({
  token,
  action,
  reason = "other",
  comment = "",
  setBusy = false,
}) {
  if (!token || !["accept", "decline"].includes(action)) {
    throw new ServiceError(
      400,
      "INVALID_OFFER_ACTION",
      "Valid offer token and action ('accept' or 'decline') are required",
    );
  }

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch {
    throw new ServiceError(
      401,
      "OFFER_LINK_EXPIRED",
      "This response link has expired or is invalid",
    );
  }

  if (payload.type !== "service_offer_response") {
    throw new ServiceError(400, "INVALID_TOKEN_TYPE", "Invalid token type");
  }

  const request = await ServiceRequest.findById(payload.requestId);
  if (!request) {
    throw new ServiceError(
      404,
      "SERVICE_REQUEST_NOT_FOUND",
      "Service request not found",
    );
  }

  if (request.status !== "searching") {
    throw new ServiceError(
      409,
      "SERVICE_REQUEST_NOT_SEARCHING",
      `This request is already in status '${request.status}'`,
      { status: request.status },
    );
  }

  const attempt = request.dispatchHistory.find(
    (item) =>
      item.offerTokenJti === payload.jti &&
      String(item.specialist) === String(payload.specialistId),
  );

  if (!attempt || attempt.outcome !== "pending") {
    throw new ServiceError(
      409,
      "OFFER_ALREADY_ANSWERED_OR_EXPIRED",
      "This offer has already been answered or expired",
    );
  }

  const specialist = await Specialist.findById(payload.specialistId);
  if (!specialist) {
    throw new ServiceError(
      404,
      "SPECIALIST_NOT_FOUND",
      "Specialist profile not found",
    );
  }

  if (action === "accept") {
    const { updated, now } = await acceptOfferAtomically({
      requestId: request._id,
      specialist,
      attempt,
      offerTokenJti: payload.jti,
      responseChannel: "email_magic_link",
    });

    await handleAcceptedSideEffects({
      updatedRequest: updated,
      attempt,
      specialist,
      offerTokenJti: payload.jti,
      acceptedAt: now,
    });

    return {
      code: "OFFER_ACCEPTED",
      message: "Service request accepted! Client contact details unlocked.",
      serviceRequest: updated,
      clientContact: updated.clientContact,
    };
  }

  await declineAndEnqueueNextDispatch({
    requestId: request._id,
    specialist,
    offerTokenJti: payload.jti,
    responseChannel: "email_magic_link",
    declineReasonCode: reason,
    declineReason: comment,
    setBusy,
  });

  return {
    code: "OFFER_DECLINED",
    message:
      "Offer declined. The request was immediately forwarded to the next specialist.",
  };
}

export async function respondFromCabinetService({
  userId,
  requestId,
  action,
  reason = "other",
  comment = "",
  setBusy = false,
}) {
  if (!["accept", "decline"].includes(action)) {
    throw new ServiceError(
      400,
      "INVALID_OFFER_ACTION",
      "Action must be 'accept' or 'decline'",
    );
  }

  const request = await ServiceRequest.findById(requestId);
  if (!request || request.status !== "searching") {
    throw new ServiceError(
      409,
      "SERVICE_REQUEST_NOT_SEARCHING",
      "Service request is not awaiting a response",
    );
  }

  const specialist = await Specialist.findById(request.currentOfferSpecialist);
  if (!specialist || String(specialist.author) !== String(userId)) {
    throw new ServiceError(
      403,
      "FORBIDDEN_OFFER_RESPONSE",
      "You are not authorized to respond to this offer",
    );
  }

  const attempt = [...request.dispatchHistory]
    .reverse()
    .find(
      (item) =>
        String(item.specialist) === String(specialist._id) &&
        item.outcome === "pending",
    );

  if (!attempt) {
    throw new ServiceError(409, "NO_PENDING_OFFER", "No pending offer found");
  }

  if (action === "accept") {
    const { updated, now } = await acceptOfferAtomically({
      requestId: request._id,
      specialist,
      attempt,
      offerTokenJti: attempt.offerTokenJti,
      responseChannel: "web_cabinet",
    });

    await handleAcceptedSideEffects({
      updatedRequest: updated,
      attempt,
      specialist,
      offerTokenJti: attempt.offerTokenJti,
      acceptedAt: now,
    });

    return {
      code: "OFFER_ACCEPTED",
      message: "Request accepted",
      serviceRequest: updated,
    };
  }

  await declineAndEnqueueNextDispatch({
    requestId: request._id,
    specialist,
    offerTokenJti: attempt.offerTokenJti,
    responseChannel: "web_cabinet",
    declineReasonCode: reason,
    declineReason: comment,
    setBusy,
  });

  return {
    code: "OFFER_DECLINED",
    message: "Request declined and reassigned",
  };
}

export async function getMyServiceRequestsService(userId) {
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
      .populate("dispatchHistory.specialist", "name specialistCode entityType"),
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
    return {
      ...obj,
      dispatchStatus: deriveDispatchStatus(obj),
    };
  });

  const asSpecialist = asSpecialistRaw.map((doc) =>
    toSpecialistRequestDTO(doc.toObject(), specialistIdStrings),
  );

  return {
    specialistProfiles: ownedSpecialists,
    asClient,
    asSpecialist,
  };
}

export async function completeServiceRequestService({
  userId,
  requestId,
  agreedPrice,
}) {
  const request = await ServiceRequest.findById(requestId);
  if (!request) {
    throw new ServiceError(
      404,
      "SERVICE_REQUEST_NOT_FOUND",
      "Service request not found",
    );
  }

  const specialist = await Specialist.findById(request.assignedSpecialist);
  const isClient = String(request.client) === String(userId);
  const isSpecialist =
    specialist && String(specialist.author) === String(userId);

  if (!isClient && !isSpecialist) {
    throw new ServiceError(403, "ACCESS_DENIED", "Access denied");
  }

  if (!["accepted", "in_progress"].includes(request.status)) {
    throw new ServiceError(
      409,
      "INVALID_STATUS_TRANSITION",
      `Cannot complete request in status '${request.status}'`,
    );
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

  return request;
}

export async function submitServiceReviewService({
  userId,
  requestId,
  rating,
  comment = "",
}) {
  if (typeof rating !== "number" || rating < 1 || rating > 5) {
    throw new ServiceError(
      400,
      "INVALID_RATING",
      "Rating must be a number between 1 and 5",
    );
  }

  const request = await ServiceRequest.findById(requestId);
  if (!request || String(request.client) !== String(userId)) {
    throw new ServiceError(
      403,
      "FORBIDDEN_REVIEW",
      "Not authorized to review this request",
    );
  }

  if (request.status !== "completed") {
    throw new ServiceError(
      400,
      "REQUEST_NOT_COMPLETED",
      "Reviews can only be submitted for completed requests",
    );
  }

  if (request.review?.rating) {
    throw new ServiceError(
      409,
      "REVIEW_ALREADY_EXISTS",
      "Review has already been submitted for this request",
    );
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

  return request;
}

export async function updateAvailabilityStatusService({
  userId,
  specialistId,
  status,
  vacationUntil = null,
}) {
  if (!["available", "busy", "vacation", "offline"].includes(status)) {
    throw new ServiceError(
      400,
      "INVALID_AVAILABILITY_STATUS",
      "Invalid availability status",
    );
  }

  const query = specialistId
    ? { _id: specialistId, author: userId }
    : { author: userId };

  const specialist = await Specialist.findOne(query);
  if (!specialist) {
    throw new ServiceError(
      404,
      "SPECIALIST_NOT_FOUND",
      "Specialist profile not found",
    );
  }

  specialist.availability = {
    status,
    updatedAt: new Date(),
    vacationUntil: status === "vacation" ? vacationUntil : null,
  };
  await specialist.save();

  return specialist.availability;
}

export async function toggleBlacklistEntryService({
  userId,
  targetType,
  targetId,
  action = "block",
  reason = "",
}) {
  if (
    !["specialist", "user"].includes(targetType) ||
    !["block", "unblock"].includes(action) ||
    !targetId
  ) {
    throw new ServiceError(
      400,
      "INVALID_BLACKLIST_PARAMS",
      "Provide targetType ('specialist'|'user'), targetId, and action ('block'|'unblock')",
    );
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
    return {
      code:
        action === "block"
          ? "SPECIALIST_BLACKLISTED"
          : "SPECIALIST_UNBLACKLISTED",
      message: `Specialist ${action === "block" ? "added to" : "removed from"} your blacklist`,
    };
  }

  const specialist = await Specialist.findOne({ author: userId });
  if (!specialist) {
    throw new ServiceError(
      404,
      "SPECIALIST_NOT_FOUND",
      "Specialist profile not found",
    );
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
  return {
    code: action === "block" ? "CLIENT_BLACKLISTED" : "CLIENT_UNBLACKLISTED",
    message: `Client ${action === "block" ? "added to" : "removed from"} your blacklist`,
  };
}

export async function getSpecialistReviewsService(specialistId) {
  const completedWithReviews = await ServiceRequest.find({
    assignedSpecialist: specialistId,
    status: "completed",
    "review.rating": { $exists: true, $ne: null },
  })
    .sort({ "review.createdAt": -1 })
    .limit(20)
    .select("title review completedAt client")
    .populate("client", "firstName lastName");

  return completedWithReviews.map((item) => ({
    id: item._id,
    taskTitle: item.title,
    rating: item.review.rating,
    comment: item.review.comment || "",
    createdAt: item.review.createdAt || item.completedAt,
    authorName: item.client?.firstName
      ? `${item.client.firstName} ${item.client.lastName ? item.client.lastName[0] + "." : ""}`.trim()
      : "Verified Client",
  }));
}
