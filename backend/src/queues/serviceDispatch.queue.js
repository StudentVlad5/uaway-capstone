import { Queue, Worker } from "bullmq";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import mongoose from "mongoose";
import { bullmqConnection } from "../config/redis.js";
import ServiceRequest from "../models/serviceRequest.model.js";
import Specialist from "../models/specialist.model.js";
import User from "../models/user.model.js";
import {
  findAndRankSpecialists,
  calculateSpecialistRiskScore,
} from "../services/matching.service.js";
import { sendSpecialistOfferEmail } from "../services/dispatchEmail.service.js";

const QUEUE_NAME = "service-dispatch-queue";
const DISPATCH_LOCK_MS = 60 * 1000; // 60 seconds for matching and offer creation

const JWT_SECRET = process.env.JWT_SECRET || process.env.SECRET_KEY;
if (!JWT_SECRET || !JWT_SECRET.trim()) {
  throw new Error(
    "Missing required environment variable: JWT_SECRET (or SECRET_KEY)",
  );
}

export const serviceDispatchQueue = new Queue(QUEUE_NAME, {
  connection: bullmqConnection,
  defaultJobOptions: {
    removeOnComplete: 200,
    removeOnFail: 200,
  },
});

async function enqueueNextDispatch(requestId, session = null) {
  const { createDispatchEvent } = await import("../services/outbox.service.js");
  return createDispatchEvent(requestId, session);
}

async function runTriggerDispatch(eventId) {
  const { triggerDispatch } = await import("../services/outbox.service.js");
  return triggerDispatch(eventId);
}

/**
 * Atomically reserves a service request for dispatch.
 * Allows reclaiming the lock if the previous lock has expired.
 */
export async function acquireDispatchLock(requestId, lockOwner) {
  const now = new Date();
  const lockUntil = new Date(now.getTime() + DISPATCH_LOCK_MS);

  return ServiceRequest.findOneAndUpdate(
    {
      _id: requestId,
      status: "searching",
      $or: [
        { dispatchLockUntil: null },
        { dispatchLockUntil: { $exists: false } },
        { dispatchLockUntil: { $lte: now } },
      ],
    },
    {
      $set: {
        dispatchLockUntil: lockUntil,
        dispatchLockOwner: lockOwner,
      },
    },
    { new: true },
  );
}

/**
 * Releases the lock ONLY if this worker still owns it (lockOwner).
 */
export async function releaseDispatchLock(requestId, lockOwner) {
  await ServiceRequest.updateOne(
    { _id: requestId, dispatchLockOwner: lockOwner },
    { $set: { dispatchLockUntil: null, dispatchLockOwner: null } },
  );
}

/**
 * Dispatches a service request to the next eligible candidate (direct or auto_dispatch),
 * or resumes incomplete delivery for an existing pending offer.
 *
 * Returns a typed status object:
 * - { status: "DISPATCHED", specialist, expiresAt, matchScore, distanceKm }
 * - { status: "ALREADY_DISPATCHED", specialistId, jti }
 * - { status: "EXPIRED_REQUEUED", jti }
 * - { status: "LOCKED" }
 * - { status: "NO_MATCH" }
 * - { status: "REQUEST_CLOSED" }
 */
export async function dispatchToNextCandidate(requestId) {
  const lockOwner = crypto.randomBytes(12).toString("hex");
  const request = await acquireDispatchLock(requestId, lockOwner);

  if (!request) {
    const existing = await ServiceRequest.findById(requestId).select("status");
    if (!existing || existing.status !== "searching") {
      return { status: "REQUEST_CLOSED" };
    }
    return { status: "LOCKED" };
  }

  let nextEventToTrigger = null;

  try {
    // Resume delivery if a pending offer already exists instead of creating a duplicate offer
    const pendingAttempt = [...request.dispatchHistory]
      .reverse()
      .find((item) => item.outcome === "pending");

    let targetAttempt = pendingAttempt;
    let specialist = null;
    let updatedRequest = request;

    if (pendingAttempt) {
      // Do not re-deliver an offer whose SLA has already expired
      if (new Date(pendingAttempt.expiresAt) <= new Date()) {
        const session = await mongoose.startSession();
        let nextEvent = null;

        try {
          session.startTransaction();

          const expiredReq = await ServiceRequest.findOneAndUpdate(
            {
              _id: request._id,
              status: "searching",
              dispatchLockOwner: lockOwner,
              dispatchHistory: {
                $elemMatch: {
                  offerTokenJti: pendingAttempt.offerTokenJti,
                  outcome: "pending",
                },
              },
            },
            {
              $set: {
                currentOfferSpecialist: null,
                currentOfferExpiresAt: null,
                "dispatchHistory.$.outcome": "expired",
                "dispatchHistory.$.respondedAt": new Date(),
                "dispatchHistory.$.responseChannel": "system_timeout",
              },
            },
            { new: true, session },
          );

          if (expiredReq) {
            nextEvent = await enqueueNextDispatch(expiredReq._id, session);
          }

          await session.commitTransaction();
        } catch (txErr) {
          await session.abortTransaction();
          throw txErr;
        } finally {
          session.endSession();
        }

        if (nextEvent) {
          await cancelOfferTimers(request._id, pendingAttempt.offerTokenJti);
          nextEventToTrigger = nextEvent;
          return {
            status: "EXPIRED_REQUEUED",
            jti: pendingAttempt.offerTokenJti,
          };
        }

        return { status: "REQUEST_CLOSED" };
      }

      const emailDone = ["sent", "skipped"].includes(
        pendingAttempt.delivery?.emailStatus,
      );
      const reminderDone = Boolean(pendingAttempt.delivery?.reminderScheduled);
      const expireDone = Boolean(pendingAttempt.delivery?.expirationScheduled);

      if (emailDone && reminderDone && expireDone) {
        return {
          status: "ALREADY_DISPATCHED",
          specialistId: String(pendingAttempt.specialist),
          jti: pendingAttempt.offerTokenJti,
        };
      }

      specialist = await Specialist.findById(pendingAttempt.specialist);
      if (!specialist) {
        return { status: "NO_MATCH" };
      }
    } else {
      const alreadyTriedIds = request.dispatchHistory
        .filter(
          (item) =>
            ["sent", "skipped"].includes(item.delivery?.emailStatus) ||
            item.outcome !== "pending",
        )
        .map((item) => String(item.specialist));

      let selectedCandidate = null;
      let newRadiusKm = request.searchRadiusKm;

      if (
        request.dispatchMode === "direct" &&
        alreadyTriedIds.length === 0 &&
        request.currentOfferSpecialist
      ) {
        const directSpec = await Specialist.findById(
          request.currentOfferSpecialist,
        );
        if (
          directSpec &&
          directSpec.isActive &&
          directSpec.moderationStatus === "approved" &&
          String(directSpec.author) !== String(request.client)
        ) {
          selectedCandidate = {
            specialist: directSpec,
            distanceKm: 0,
            matchScore: 100,
          };
        }
      } else {
        let ranked = await findAndRankSpecialists({
          clientId: request.client,
          category: request.category,
          lat: request.location.lat,
          lng: request.location.lng,
          searchRadiusKm: request.searchRadiusKm,
          estimatedBudget: request.estimatedBudget,
          urgency: request.urgency,
          excludedSpecialistIds: alreadyTriedIds,
          limit: 1,
        });

        if (ranked.length === 0 && request.searchRadiusKm < 60) {
          ranked = await findAndRankSpecialists({
            clientId: request.client,
            category: request.category,
            lat: request.location.lat,
            lng: request.location.lng,
            searchRadiusKm: 60,
            estimatedBudget: request.estimatedBudget,
            urgency: request.urgency,
            excludedSpecialistIds: alreadyTriedIds,
            limit: 1,
          });

          if (ranked.length > 0) {
            newRadiusKm = 60;
          }
        }

        if (ranked.length > 0) {
          selectedCandidate = ranked[0];
        }
      }

      if (!selectedCandidate) {
        await ServiceRequest.findOneAndUpdate(
          {
            _id: request._id,
            status: "searching",
            dispatchLockOwner: lockOwner,
          },
          {
            $set: {
              status: "no_masters",
              currentOfferSpecialist: null,
              currentOfferExpiresAt: null,
            },
          },
        );
        return { status: "NO_MATCH" };
      }

      specialist = selectedCandidate.specialist;
      const { distanceKm, matchScore } = selectedCandidate;
      const slaMs = computeAdaptiveSlaMs(request.urgency);
      const reminderMs = Math.round(slaMs * 0.5);
      const now = new Date();
      const expiresAt = new Date(now.getTime() + slaMs);
      const reminderAt = new Date(now.getTime() + reminderMs);
      const jti = crypto.randomBytes(8).toString("hex");

      updatedRequest = await ServiceRequest.findOneAndUpdate(
        {
          _id: request._id,
          status: "searching",
          dispatchLockOwner: lockOwner,
        },
        {
          $set: {
            currentOfferSpecialist: specialist._id,
            currentOfferExpiresAt: expiresAt,
            searchRadiusKm: newRadiusKm,
          },
          $push: {
            dispatchHistory: {
              specialist: specialist._id,
              specialistCode: specialist.specialistCode,
              matchScore,
              distanceKm,
              offerTokenJti: jti,
              offeredAt: now,
              reminderAt,
              reminderSent: false,
              expiresAt,
              outcome: "pending",
              delivery: {
                emailStatus: "pending",
                reminderScheduled: false,
                expirationScheduled: false,
                deliveredAt: null,
              },
              reminderDelivery: {
                status: "pending",
                lockedUntil: null,
                sentAt: null,
                attempts: 0,
              },
            },
          },
        },
        { new: true },
      );

      if (!updatedRequest) {
        return { status: "REQUEST_CLOSED" };
      }

      targetAttempt = updatedRequest.dispatchHistory.find(
        (item) => item.offerTokenJti === jti,
      );
    }

    const jti = targetAttempt.offerTokenJti;
    const expiresAt = new Date(targetAttempt.expiresAt);
    const reminderAt = new Date(targetAttempt.reminderAt);
    const remainingSlaMs = Math.max(1000, expiresAt.getTime() - Date.now());
    const remainingReminderMs = Math.max(0, reminderAt.getTime() - Date.now());

    // Step 1: Send offer email if not yet confirmed sent
    if (!["sent", "skipped"].includes(targetAttempt.delivery?.emailStatus)) {
      const offerToken = generateOfferMagicToken({
        requestId: updatedRequest._id,
        specialistId: specialist._id,
        jti,
        expiresInSec: remainingSlaMs / 1000 + 600,
      });

      const ownerUser = await User.findById(specialist.author).select("locale");

      try {
        const delivery = await sendSpecialistOfferEmail({
          specialist,
          recipientLocale: ownerUser?.locale,
          serviceRequest: updatedRequest,
          offerToken,
          distanceKm: targetAttempt.distanceKm || 0,
          expiresAt,
          isReminder: false,
        });

        if (delivery?.status === "SENT") {
          await ServiceRequest.updateOne(
            {
              _id: updatedRequest._id,
              "dispatchHistory.offerTokenJti": jti,
            },
            {
              $set: {
                "dispatchHistory.$.delivery.emailStatus": "sent",
                "dispatchHistory.$.delivery.deliveredAt": new Date(),
              },
            },
          );
        } else {
          await ServiceRequest.updateOne(
            {
              _id: updatedRequest._id,
              "dispatchHistory.offerTokenJti": jti,
            },
            {
              $set: {
                "dispatchHistory.$.delivery.emailStatus": "skipped",
              },
            },
          );
        }
      } catch (emailErr) {
        await ServiceRequest.updateOne(
          {
            _id: updatedRequest._id,
            "dispatchHistory.offerTokenJti": jti,
          },
          {
            $set: { "dispatchHistory.$.delivery.emailStatus": "failed" },
          },
        );
        throw emailErr;
      }
    }

    // Step 2: Schedule reminder timer if not yet scheduled
    if (!targetAttempt.delivery?.reminderScheduled) {
      await serviceDispatchQueue.add(
        "offer-reminder",
        {
          requestId: String(updatedRequest._id),
          specialistId: String(specialist._id),
          jti,
        },
        {
          delay: remainingReminderMs,
          jobId: `reminder-${updatedRequest._id}-${jti}`,
          attempts: 6,
          backoff: {
            type: "exponential",
            delay: 15000,
          },
        },
      );

      await ServiceRequest.updateOne(
        {
          _id: updatedRequest._id,
          "dispatchHistory.offerTokenJti": jti,
        },
        {
          $set: { "dispatchHistory.$.delivery.reminderScheduled": true },
        },
      );
    }

    // Step 3: Schedule expiration timer if not yet scheduled
    if (!targetAttempt.delivery?.expirationScheduled) {
      await serviceDispatchQueue.add(
        "offer-expire",
        {
          requestId: String(updatedRequest._id),
          specialistId: String(specialist._id),
          jti,
        },
        {
          delay: remainingSlaMs,
          jobId: `expire:${updatedRequest._id}:${jti}`,
        },
      );

      await ServiceRequest.updateOne(
        {
          _id: updatedRequest._id,
          "dispatchHistory.offerTokenJti": jti,
        },
        {
          $set: { "dispatchHistory.$.delivery.expirationScheduled": true },
        },
      );
    }

    return {
      status: "DISPATCHED",
      specialist,
      expiresAt,
      matchScore: targetAttempt.matchScore,
      distanceKm: targetAttempt.distanceKm,
    };
  } finally {
    await releaseDispatchLock(requestId, lockOwner);
    if (nextEventToTrigger) {
      await runTriggerDispatch(nextEventToTrigger._id);
    }
  }
}

/**
 * Calculates adaptive SLA window (ms) based on urgency and night quiet hours (21:00 - 08:00).
 */
export function computeAdaptiveSlaMs(urgency = "scheduled") {
  const now = new Date();
  let durationMs;

  if (urgency === "urgent_now") {
    durationMs = 35 * 60 * 1000; // 35 minutes
  } else if (urgency === "today") {
    durationMs = 2 * 60 * 60 * 1000; // 2 hours
  } else {
    durationMs = 6 * 60 * 60 * 1000; // 6 hours
  }

  if (urgency !== "urgent_now") {
    const expiryDate = new Date(now.getTime() + durationMs);
    const hour = expiryDate.getHours();
    if (hour >= 21 || hour < 8) {
      const nextMorning = new Date(expiryDate);
      if (hour >= 21) {
        nextMorning.setDate(nextMorning.getDate() + 1);
      }
      nextMorning.setHours(9, 0, 0, 0);
      durationMs = Math.max(durationMs, nextMorning.getTime() - now.getTime());
    }
  }

  return durationMs;
}

/**
 * Generates a signed one-click Magic Link JWT for specialist email/push response.
 */
export function generateOfferMagicToken({
  requestId,
  specialistId,
  jti,
  expiresInSec,
}) {
  return jwt.sign(
    {
      type: "service_offer_response",
      requestId: String(requestId),
      specialistId: String(specialistId),
      jti,
    },
    JWT_SECRET,
    { expiresIn: Math.max(300, Math.ceil(expiresInSec)) },
  );
}

/**
 * Cancels scheduled reminder and expiry jobs for a given offer attempt.
 */
export async function cancelOfferTimers(requestId, jti) {
  if (!jti) return;
  const reminderJobId = `reminder-${requestId}-${jti}`;
  const expireJobId = `expire:${requestId}:${jti}`;

  for (const jobId of [reminderJobId, expireJobId]) {
    try {
      const job = await serviceDispatchQueue.getJob(jobId);
      if (job) {
        await job.remove();
      }
    } catch {
      // Job may already be active or completed
    }
  }
}

let workerInstance = null;

/**
 * Starts the BullMQ Worker handling midpoint reminders and SLA expiration cascades.
 */
export function startServiceDispatchWorker() {
  if (workerInstance) {
    return workerInstance;
  }

  workerInstance = new Worker(
    QUEUE_NAME,
    async (job) => {
      const { requestId, specialistId, jti } = job.data;

      if (job.name === "offer-reminder") {
        const now = new Date();
        const lockUntil = new Date(now.getTime() + 2 * 60 * 1000);

        // Atomically claim reminder delivery so SMTP errors can be retried
        const updated = await ServiceRequest.findOneAndUpdate(
          {
            _id: requestId,
            status: "searching",
            dispatchHistory: {
              $elemMatch: {
                offerTokenJti: jti,
                outcome: "pending",
                $or: [
                  { "reminderDelivery.status": { $in: ["pending", "failed"] } },
                  { "reminderDelivery.status": { $exists: false } },
                  {
                    "reminderDelivery.status": "sending",
                    "reminderDelivery.lockedUntil": { $lte: now },
                  },
                ],
              },
            },
          },
          {
            $set: {
              "dispatchHistory.$.reminderDelivery.status": "sending",
              "dispatchHistory.$.reminderDelivery.lockedUntil": lockUntil,
            },
            $inc: {
              "dispatchHistory.$.reminderDelivery.attempts": 1,
            },
          },
          { new: true },
        );

        if (!updated) {
          const current = await ServiceRequest.findById(requestId)
            .select("status dispatchHistory")
            .lean();

          const currentAttempt = current?.dispatchHistory?.find(
            (item) => item.offerTokenJti === jti,
          );
          const reminderStatus = currentAttempt?.reminderDelivery?.status;
          const lockedUntil = currentAttempt?.reminderDelivery?.lockedUntil
            ? new Date(currentAttempt.reminderDelivery.lockedUntil)
            : null;

          // Якщо заявка вже закрита або нагадування завершене — виходимо чисто
          if (
            !current ||
            current.status !== "searching" ||
            !currentAttempt ||
            currentAttempt.outcome !== "pending" ||
            ["sent", "skipped"].includes(reminderStatus)
          ) {
            return;
          }

          // Якщо інший worker прямо зараз тримає активне блокування — кидаємо помилку,
          // щоб BullMQ повторив спробу після backoff (а не позначив job як успішний)
          if (
            reminderStatus === "sending" &&
            lockedUntil &&
            lockedUntil > now
          ) {
            throw new Error(
              `Reminder delivery lock is active until ${lockedUntil.toISOString()}`,
            );
          }

          // Якщо lock щойно прострочився між двома запитами — теж просимо BullMQ повторити
          throw new Error("Reminder delivery claim contention; retrying");
        }

        const attempt = updated.dispatchHistory.find(
          (item) => item.offerTokenJti === jti,
        );
        const specialist = await Specialist.findById(specialistId);

        if (
          !attempt ||
          !specialist ||
          new Date(attempt.expiresAt) <= new Date()
        ) {
          await ServiceRequest.updateOne(
            { _id: requestId, "dispatchHistory.offerTokenJti": jti },
            {
              $set: {
                "dispatchHistory.$.reminderDelivery.status": "skipped",
                "dispatchHistory.$.reminderDelivery.lockedUntil": null,
              },
            },
          );
          return;
        }

        const offerToken = generateOfferMagicToken({
          requestId: updated._id,
          specialistId: specialist._id,
          jti,
          expiresInSec:
            (new Date(attempt.expiresAt).getTime() - Date.now()) / 1000 + 600,
        });

        const ownerUser = await User.findById(specialist.author).select(
          "locale",
        );

        try {
          const delivery = await sendSpecialistOfferEmail({
            specialist,
            recipientLocale: ownerUser?.locale,
            serviceRequest: updated,
            offerToken,
            distanceKm: attempt.distanceKm || 0,
            expiresAt: attempt.expiresAt,
            isReminder: true,
          });

          if (delivery?.status === "SENT") {
            await ServiceRequest.updateOne(
              { _id: requestId, "dispatchHistory.offerTokenJti": jti },
              {
                $set: {
                  "dispatchHistory.$.reminderSent": true,
                  "dispatchHistory.$.reminderDelivery.status": "sent",
                  "dispatchHistory.$.reminderDelivery.sentAt": new Date(),
                  "dispatchHistory.$.reminderDelivery.lockedUntil": null,
                },
              },
            );
          } else {
            await ServiceRequest.updateOne(
              { _id: requestId, "dispatchHistory.offerTokenJti": jti },
              {
                $set: {
                  "dispatchHistory.$.reminderDelivery.status": "skipped",
                  "dispatchHistory.$.reminderDelivery.lockedUntil": null,
                },
              },
            );
          }
        } catch (err) {
          await ServiceRequest.updateOne(
            { _id: requestId, "dispatchHistory.offerTokenJti": jti },
            {
              $set: {
                "dispatchHistory.$.reminderDelivery.status": "failed",
                "dispatchHistory.$.reminderDelivery.lockedUntil": null,
              },
            },
          );
          throw err;
        }
      }

      if (job.name === "offer-expire") {
        const session = await mongoose.startSession();
        let updated;
        let nextEvent = null;

        try {
          session.startTransaction();

          // Atomically transition outcome from "pending" to "expired" to prevent duplicate runs
          updated = await ServiceRequest.findOneAndUpdate(
            {
              _id: requestId,
              status: "searching",
              dispatchHistory: {
                $elemMatch: {
                  offerTokenJti: jti,
                  outcome: "pending",
                },
              },
            },
            {
              $set: {
                currentOfferSpecialist: null,
                currentOfferExpiresAt: null,
                "dispatchHistory.$.outcome": "expired",
                "dispatchHistory.$.respondedAt": new Date(),
                "dispatchHistory.$.responseChannel": "system_timeout",
              },
            },
            { new: true, session },
          );

          if (updated) {
            nextEvent = await enqueueNextDispatch(updated._id, session);
          }

          await session.commitTransaction();
        } catch (txErr) {
          await session.abortTransaction();
          throw txErr;
        } finally {
          session.endSession();
        }

        if (!updated) return;

        const expiredAttempt = updated.dispatchHistory.find(
          (item) => item.offerTokenJti === jti,
        );
        const wasSent = expiredAttempt?.delivery?.emailStatus === "sent";

        // Only penalize specialist metrics if the offer email was actually sent
        if (wasSent) {
          const specialist = await Specialist.findById(specialistId);
          if (specialist) {
            specialist.performanceMetrics.ignoredOffersCount =
              (specialist.performanceMetrics.ignoredOffersCount || 0) + 1;
            specialist.performanceMetrics.riskScore =
              calculateSpecialistRiskScore(specialist.performanceMetrics);
            await specialist.save();
          }
        }

        if (nextEvent) {
          await runTriggerDispatch(nextEvent._id);
        }
      }
    },
    {
      connection: bullmqConnection,
      concurrency: 1,
      drainDelay: 30000,
      stalledInterval: 300000,
      lockDuration: 60000,
    },
  );

  workerInstance.on("failed", (job, err) => {
    console.error(`❌ Dispatch worker job ${job?.id} failed:`, err.message);
  });

  console.log("✅ Service dispatch worker started");
  return workerInstance;
}
