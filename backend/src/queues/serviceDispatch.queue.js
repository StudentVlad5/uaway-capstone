import { Queue, Worker } from "bullmq";
import jwt from "jsonwebtoken";
import crypto from "crypto";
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

  // Respect quiet hours (21:00 to 08:00) for non-emergency requests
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
  const reminderJobId = `reminder:${requestId}:${jti}`;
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

/**
 * Dispatches a service request to the next eligible candidate (direct or auto_dispatch).
 */
export async function dispatchToNextCandidate(requestId) {
  const request = await ServiceRequest.findById(requestId);
  if (!request || request.status !== "searching") {
    return null;
  }

  const alreadyTriedIds = request.dispatchHistory.map((item) =>
    String(item.specialist),
  );

  let selectedCandidate = null;

  if (
    request.dispatchMode === "direct" &&
    alreadyTriedIds.length === 0 &&
    request.currentOfferSpecialist
  ) {
    // First attempt in direct mode targets the specialist chosen by the client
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
    // Auto-dispatch mode (or fallback after direct decline/timeout)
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

    // If no specialists found within initial radius, widen search radius up to 60 km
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
        request.searchRadiusKm = 60;
      }
    }

    if (ranked.length > 0) {
      selectedCandidate = ranked[0];
    }
  }

  // No eligible specialists remaining
  if (!selectedCandidate) {
    request.status = "no_masters";
    request.currentOfferSpecialist = null;
    request.currentOfferExpiresAt = null;
    await request.save();
    return null;
  }

  const { specialist, distanceKm, matchScore } = selectedCandidate;
  const slaMs = computeAdaptiveSlaMs(request.urgency);
  const reminderMs = Math.round(slaMs * 0.5);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + slaMs);
  const reminderAt = new Date(now.getTime() + reminderMs);
  const jti = crypto.randomBytes(8).toString("hex");

  request.currentOfferSpecialist = specialist._id;
  request.currentOfferExpiresAt = expiresAt;
  request.dispatchHistory.push({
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
  });

  await request.save();

  const offerToken = generateOfferMagicToken({
    requestId: request._id,
    specialistId: specialist._id,
    jti,
    expiresInSec: slaMs / 1000 + 600,
  });

  // Fetch owning user's preferred UI locale so email is sent in their language (fallback: EN)
  const ownerUser = await User.findById(specialist.author).select("locale");

  // Send immediate localized email notification with one-click Accept / Decline buttons
  await sendSpecialistOfferEmail({
    specialist,
    recipientLocale: ownerUser?.locale,
    serviceRequest: request,
    offerToken,
    distanceKm,
    expiresAt,
    isReminder: false,
  });

  // Schedule 50% midpoint gentle reminder
  await serviceDispatchQueue.add(
    "offer-reminder",
    {
      requestId: String(request._id),
      specialistId: String(specialist._id),
      jti,
    },
    { delay: reminderMs, jobId: `reminder:${request._id}:${jti}` },
  );

  // Schedule SLA expiration & automatic cascade to next specialist
  await serviceDispatchQueue.add(
    "offer-expire",
    {
      requestId: String(request._id),
      specialistId: String(specialist._id),
      jti,
    },
    { delay: slaMs, jobId: `expire:${request._id}:${jti}` },
  );

  return { specialist, expiresAt, matchScore, distanceKm };
}

let workerInstance = null;

/**
 * Starts the BullMQ Worker handling midpoint reminders and SLA expiration cascades.
 * Must be called explicitly during server/worker startup rather than on module import.
 */
export function startServiceDispatchWorker() {
  if (workerInstance) {
    return workerInstance;
  }

  workerInstance = new Worker(
    QUEUE_NAME,
    async (job) => {
      const { requestId, specialistId, jti } = job.data;
      const request = await ServiceRequest.findById(requestId);

      if (!request || request.status !== "searching") {
        return;
      }

      const attempt = request.dispatchHistory.find(
        (item) => item.offerTokenJti === jti && item.outcome === "pending",
      );

      if (!attempt) {
        return;
      }

      const specialist = await Specialist.findById(specialistId);
      if (!specialist) {
        return;
      }

      if (job.name === "offer-reminder") {
        const offerToken = generateOfferMagicToken({
          requestId: request._id,
          specialistId: specialist._id,
          jti,
          expiresInSec:
            (new Date(attempt.expiresAt).getTime() - Date.now()) / 1000 + 600,
        });

        attempt.reminderSent = true;
        await request.save();

        const ownerUser = await User.findById(specialist.author).select(
          "locale",
        );

        await sendSpecialistOfferEmail({
          specialist,
          recipientLocale: ownerUser?.locale,
          serviceRequest: request,
          offerToken,
          distanceKm: attempt.distanceKm || 0,
          expiresAt: attempt.expiresAt,
          isReminder: true,
        });
      }

      if (job.name === "offer-expire") {
        attempt.outcome = "expired";
        attempt.respondedAt = new Date();
        attempt.responseChannel = "system_timeout";
        await request.save();

        // Increment ignoredOffersCount and recalculate Risk Score on silent timeout
        specialist.performanceMetrics.ignoredOffersCount =
          (specialist.performanceMetrics.ignoredOffersCount || 0) + 1;
        specialist.performanceMetrics.riskScore = calculateSpecialistRiskScore(
          specialist.performanceMetrics,
        );
        await specialist.save();

        // Immediately cascade to the next highest-scoring specialist
        await dispatchToNextCandidate(request._id);
      }
    },
    {
      connection: bullmqConnection,
      concurrency: 1,
      drainDelay: 30000, // пауза 30 с, коли черга порожня (замість 5 с)
      stalledInterval: 300000, // перевірка "завислих" задач раз на 5 хв (замість 30 с)
      lockDuration: 60000, // час утримання задачі 60 с
    },
  );

  workerInstance.on("failed", (job, err) => {
    console.error(`❌ Dispatch worker job ${job?.id} failed:`, err.message);
  });

  console.log("✅ Service dispatch worker started");
  return workerInstance;
}
