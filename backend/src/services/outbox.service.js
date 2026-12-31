import crypto from "node:crypto";
import mongoose from "mongoose";
import OutboxEvent from "../models/outboxEvent.model.js";
import ServiceRequest from "../models/serviceRequest.model.js";
import { dispatchToNextCandidate } from "../queues/serviceDispatch.queue.js";

const LOCK_DURATION_MS = 2 * 60 * 1000; // 2 minutes
const MAX_RETRY_DELAY_MS = 60 * 60 * 1000; // 1 hour
const BASE_RETRY_DELAY_MS = 30 * 1000; // 30 seconds

function buildOwnerFilter(event) {
  return {
    _id: event._id,
    status: "processing",
    lockOwner: event.lockOwner,
  };
}

async function markRequestDispatchFailed(event, now = new Date(), session) {
  if (event.type !== "SERVICE_REQUEST_DISPATCH" || !event.payload?.requestId) {
    return;
  }

  const options = session ? { session } : undefined;

  await ServiceRequest.updateOne(
    {
      _id: event.payload.requestId,
      status: "searching",
      $or: [
        { activeDispatchEventId: event._id },
        { activeDispatchEventId: null },
        { activeDispatchEventId: { $exists: false } },
      ],
    },
    {
      $set: {
        dispatchStatus: "FAILED",
        dispatchFailedAt: now,
        dispatchFailureCode: "DELIVERY_RETRIES_EXHAUSTED",
      },
    },
    options,
  );
}

/**
 * Shared helper to create a dispatch OutboxEvent (optionally inside a MongoDB transaction session).
 */
export async function createDispatchEvent(requestId, session) {
  const options = session ? { session } : undefined;
  const [event] = await OutboxEvent.create(
    [
      {
        type: "SERVICE_REQUEST_DISPATCH",
        payload: { requestId: String(requestId) },
        status: "pending",
        nextRunAt: new Date(),
      },
    ],
    options,
  );

  await ServiceRequest.updateOne(
    { _id: requestId, status: "searching" },
    {
      $set: {
        activeDispatchEventId: event._id,
        dispatchStatus: "PENDING",
        dispatchFailedAt: null,
        dispatchFailureCode: null,
      },
    },
    options,
  );

  return event;
}

/**
 * Shared helper to immediately claim and process a newly created dispatch OutboxEvent.
 */
export async function triggerDispatch(eventId) {
  const claimed = await claimOutboxEvent({ eventId });

  if (!claimed) {
    return { ok: false, skipped: false, dispatchResult: { status: "PENDING" } };
  }

  return processOutboxEvent(claimed);
}

/**
 * Atomically finalizes stale processing events whose worker stopped during the final attempt,
 * updating OutboxEvent and ServiceRequest in a single MongoDB transaction.
 */
export async function finalizeExhaustedEvents(now = new Date(), limit = 20) {
  const filter = {
    status: "processing",
    lockedUntil: { $lte: now },
    $expr: { $gte: ["$attempts", "$maxAttempts"] },
  };

  let modifiedCount = 0;

  for (let i = 0; i < limit; i++) {
    let finalized = false;

    await mongoose.connection.transaction(async (session) => {
      const event = await OutboxEvent.findOneAndUpdate(
        filter,
        {
          $set: {
            status: "failed",
            lockedUntil: null,
            lockOwner: null,
            lastError: "Worker stopped during final attempt",
          },
        },
        { new: true, session },
      ).lean();

      if (!event) return;

      await markRequestDispatchFailed(event, now, session);
      finalized = true;
    });

    if (!finalized) break;
    modifiedCount += 1;
  }

  return { acknowledged: true, modifiedCount };
}

/**
 * Atomically claims either a specific OutboxEvent (when eventId is provided)
 * or the next eligible pending/stale event.
 * Events that have already exhausted maxAttempts are excluded.
 */
export async function claimOutboxEvent({
  eventId = null,
  now = new Date(),
  owner = crypto.randomUUID(),
} = {}) {
  const lockedUntil = new Date(now.getTime() + LOCK_DURATION_MS);

  const filter = {
    $expr: { $lt: ["$attempts", "$maxAttempts"] },
    $or: [
      {
        status: "pending",
        nextRunAt: { $lte: now },
        $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }],
      },
      {
        status: "processing",
        lockedUntil: { $lte: now },
      },
    ],
  };

  if (eventId) {
    filter._id = eventId;
  }

  return OutboxEvent.findOneAndUpdate(
    filter,
    {
      $set: {
        status: "processing",
        lockedUntil,
        lockOwner: owner,
      },
      $inc: { attempts: 1 },
    },
    {
      sort: { nextRunAt: 1, createdAt: 1 },
      new: true,
    },
  );
}

/**
 * Convenience wrapper for the scheduled background worker.
 */
export async function claimNextOutboxEvent(
  now = new Date(),
  owner = crypto.randomUUID(),
) {
  return claimOutboxEvent({ now, owner });
}

/**
 * Marks a claimed event as processed only if the caller still owns the lock.
 */
export async function markOutboxProcessed(event, now = new Date()) {
  const result = await OutboxEvent.updateOne(buildOwnerFilter(event), {
    $set: {
      status: "processed",
      processedAt: now,
      lockedUntil: null,
      lockOwner: null,
      lastError: null,
    },
  });

  return result.modifiedCount === 1;
}

/**
 * Reschedules a claimed event for retry with exponential backoff.
 */
export async function scheduleOutboxRetry(event, err, now = new Date()) {
  const delayMs = Math.min(
    MAX_RETRY_DELAY_MS,
    BASE_RETRY_DELAY_MS * 2 ** Math.max(0, (event.attempts || 1) - 1),
  );

  const result = await OutboxEvent.updateOne(buildOwnerFilter(event), {
    $set: {
      status: "pending",
      nextRunAt: new Date(now.getTime() + delayMs),
      lockedUntil: null,
      lockOwner: null,
      lastError: err?.message || "Outbox processing failed",
    },
  });

  return result.modifiedCount === 1;
}

/**
 * Marks a claimed event as permanently failed when retries are exhausted,
 * and marks the related ServiceRequest dispatchStatus as FAILED in the same transaction.
 */
export async function markOutboxFailed(event, err, now = new Date()) {
  let updated = false;

  await mongoose.connection.transaction(async (session) => {
    const result = await OutboxEvent.updateOne(
      buildOwnerFilter(event),
      {
        $set: {
          status: "failed",
          nextRunAt: event.nextRunAt,
          lockedUntil: null,
          lockOwner: null,
          lastError: err?.message || "Outbox processing failed",
        },
      },
      { session },
    );

    if (result.modifiedCount === 1) {
      await markRequestDispatchFailed(event, now, session);
      updated = true;
    }
  });

  return updated;
}

/**
 * Processes a single claimed OutboxEvent.
 */
export async function processOutboxEvent(event) {
  try {
    let dispatchResult = null;

    if (event.type === "SERVICE_REQUEST_DISPATCH") {
      const requestId = event.payload?.requestId;
      if (!requestId) {
        throw new Error(
          "Missing payload.requestId in SERVICE_REQUEST_DISPATCH",
        );
      }

      const request = await ServiceRequest.findById(requestId).select("status");
      // Close the event cleanly if the request was deleted or is no longer searching
      if (!request || request.status !== "searching") {
        const updated = await markOutboxProcessed(event);
        return {
          ok: updated,
          skipped: true,
          lostLock: !updated,
          dispatchResult: { status: "REQUEST_CLOSED" },
        };
      }

      dispatchResult = await dispatchToNextCandidate(requestId);

      if (dispatchResult?.status === "LOCKED") {
        const lockError = new Error("Dispatch lock is busy");
        const isExhausted = (event.attempts || 0) >= (event.maxAttempts || 5);

        const updated = isExhausted
          ? await markOutboxFailed(event, lockError)
          : await scheduleOutboxRetry(event, lockError);

        return {
          ok: false,
          failed: isExhausted,
          retryScheduled: !isExhausted && updated,
          lostLock: !updated,
          dispatchResult,
          error: lockError.message,
        };
      }
    } else {
      throw new Error(`Unknown OutboxEvent type: ${event.type}`);
    }

    const updated = await markOutboxProcessed(event);
    return {
      ok: updated,
      lostLock: !updated,
      dispatchResult,
    };
  } catch (err) {
    const isExhausted = (event.attempts || 0) >= (event.maxAttempts || 5);

    const updated = isExhausted
      ? await markOutboxFailed(event, err)
      : await scheduleOutboxRetry(event, err);

    return {
      ok: false,
      failed: isExhausted,
      retryScheduled: !isExhausted && updated,
      lostLock: !updated,
      error: err?.message,
    };
  }
}

/**
 * Claims and processes a batch of ready events in a single worker tick.
 */
export async function processOutboxBatch(limit = 10) {
  await finalizeExhaustedEvents();

  let processed = 0;

  for (let i = 0; i < limit; i++) {
    const event = await claimNextOutboxEvent();
    if (!event) break;
    await processOutboxEvent(event);
    processed += 1;
  }

  return processed;
}
