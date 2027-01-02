import { processOutboxBatch } from "../services/outbox.service.js";

const POLL_INTERVAL_MS = 15_000; // кожні 15 секунд
let timer = null;
let isRunning = false;
let currentBatchPromise = null;

export function startOutboxWorker() {
  if (timer) return;

  console.log("Outbox worker started (interval: 15s)");

  timer = setInterval(() => {
    if (isRunning) return;
    isRunning = true;
    currentBatchPromise = (async () => {
      try {
        await processOutboxBatch(10);
      } catch (err) {
        console.error("Outbox worker tick error:", err?.message || err);
      } finally {
        isRunning = false;
        currentBatchPromise = null;
      }
    })();
  }, POLL_INTERVAL_MS);

  // Дозволяє Node.js чисто завершити процес
  if (timer.unref) timer.unref();
}

export function stopOutboxWorker() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

export async function waitForOutboxIdle() {
  if (currentBatchPromise) {
    await currentBatchPromise;
  }
}