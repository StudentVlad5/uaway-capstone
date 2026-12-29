import OutboxEvent from "../models/outboxEvent.model.js";
import ServiceRequest from "../models/serviceRequest.model.js";
import { dispatchToNextCandidate } from "../queues/serviceDispatch.queue.js";

const LOCK_DURATION_MS = 2 * 60 * 1000; // 2 хв

/**
 * Атомарно забирає один готовий (або завислий) OutboxEvent.
 */
export async function claimNextOutboxEvent(now = new Date()) {
  const lockedUntil = new Date(now.getTime() + LOCK_DURATION_MS);

  return OutboxEvent.findOneAndUpdate(
    {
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
    },
    {
      $set: {
        status: "processing",
        lockedUntil,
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
 * Обробляє один конкретний OutboxEvent.
 */
export async function processOutboxEvent(event) {
  try {
    if (event.type === "SERVICE_REQUEST_DISPATCH") {
      const requestId = event.payload?.requestId;
      if (!requestId) {
        throw new Error(
          "Missing payload.requestId in SERVICE_REQUEST_DISPATCH",
        );
      }

      const request = await ServiceRequest.findById(requestId).select("status");
      // Якщо заявку вже видалили або вона більше не в пошуку — просто закриваємо подію
      if (!request || request.status !== "searching") {
        await OutboxEvent.updateOne(
          { _id: event._id },
          {
            $set: {
              status: "processed",
              processedAt: new Date(),
              lockedUntil: null,
              lastError: null,
            },
          },
        );
        return { ok: true, skipped: true };
      }

      await dispatchToNextCandidate(requestId);
    } else {
      throw new Error(`Unknown OutboxEvent type: ${event.type}`);
    }

    await OutboxEvent.updateOne(
      { _id: event._id },
      {
        $set: {
          status: "processed",
          processedAt: new Date(),
          lockedUntil: null,
          lastError: null,
        },
      },
    );

    return { ok: true };
  } catch (err) {
    const isExhausted = (event.attempts || 0) >= (event.maxAttempts || 5);
    const delayMs = Math.min(
      60 * 60 * 1000,
      30 * 1000 * 2 ** Math.max(0, (event.attempts || 1) - 1),
    );

    await OutboxEvent.updateOne(
      { _id: event._id },
      {
        $set: {
          status: isExhausted ? "failed" : "pending",
          nextRunAt: isExhausted
            ? event.nextRunAt
            : new Date(Date.now() + delayMs),
          lockedUntil: null,
          lastError: err?.message || "Outbox processing failed",
        },
      },
    );

    return { ok: false, failed: isExhausted, error: err?.message };
  }
}

/**
 * Проганяє пачку подій за один тік воркера.
 */
export async function processOutboxBatch(limit = 10) {
  let processed = 0;

  for (let i = 0; i < limit; i++) {
    const event = await claimNextOutboxEvent();
    if (!event) break;
    await processOutboxEvent(event);
    processed += 1;
  }

  return processed;
}
