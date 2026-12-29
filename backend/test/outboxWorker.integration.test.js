import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import OutboxEvent from "../src/models/outboxEvent.model.js";
import {
  claimNextOutboxEvent,
  processOutboxEvent,
} from "../src/services/outbox.service.js";
import {
  connectTestDatabase,
  clearTestDatabase,
  disconnectAndDropTestDatabase,
} from "./testDatabase.js";

test.before(async () => {
  await connectTestDatabase();
});

test.beforeEach(async () => {
  await clearTestDatabase();
});

test.after(async () => {
  await disconnectAndDropTestDatabase();
});

test("only one of two concurrent workers can claim the same pending OutboxEvent", async () => {
  const event = await OutboxEvent.create({
    type: "SERVICE_REQUEST_DISPATCH",
    payload: { requestId: String(new mongoose.Types.ObjectId()) },
    status: "pending",
    nextRunAt: new Date(Date.now() - 1000),
  });

  const [firstClaim, secondClaim] = await Promise.all([
    claimNextOutboxEvent(),
    claimNextOutboxEvent(),
  ]);

  const claimed = [firstClaim, secondClaim].filter(Boolean);
  assert.equal(claimed.length, 1);
  assert.equal(String(claimed[0]._id), String(event._id));
  assert.equal(claimed[0].status, "processing");
  assert.equal(claimed[0].attempts, 1);
  assert.ok(claimed[0].lockedUntil instanceof Date);
});

test("stale processing OutboxEvent with expired lock can be reclaimed", async () => {
  const stale = await OutboxEvent.create({
    type: "SERVICE_REQUEST_DISPATCH",
    payload: { requestId: String(new mongoose.Types.ObjectId()) },
    status: "processing",
    attempts: 1,
    lockedUntil: new Date(Date.now() - 5000),
  });

  const reclaimed = await claimNextOutboxEvent();
  assert.ok(reclaimed);
  assert.equal(String(reclaimed._id), String(stale._id));
  assert.equal(reclaimed.status, "processing");
  assert.equal(reclaimed.attempts, 2);
});

test("processOutboxEvent skips missing service request and marks event processed", async () => {
  const event = await OutboxEvent.create({
    type: "SERVICE_REQUEST_DISPATCH",
    payload: { requestId: String(new mongoose.Types.ObjectId()) },
    status: "pending",
    nextRunAt: new Date(Date.now() - 1000),
  });

  const claimed = await claimNextOutboxEvent();
  const result = await processOutboxEvent(claimed);

  assert.equal(result.ok, true);
  assert.equal(result.skipped, true);

  const updated = await OutboxEvent.findById(event._id);
  assert.equal(updated.status, "processed");
  assert.ok(updated.processedAt instanceof Date);
  assert.equal(updated.lockedUntil, null);
  assert.equal(updated.lastError, null);
});

test("processOutboxEvent schedules retry with backoff and marks failed after maxAttempts", async () => {
  const event = await OutboxEvent.create({
    type: "UNKNOWN_EVENT_TYPE",
    payload: { reason: "retry_test" },
    status: "pending",
    maxAttempts: 2,
    nextRunAt: new Date(Date.now() - 1000),
  });

  // Attempt 1 -> back to pending with nextRunAt in the future
  const firstClaim = await claimNextOutboxEvent();
  const firstResult = await processOutboxEvent(firstClaim);
  assert.equal(firstResult.ok, false);
  assert.equal(firstResult.failed, false);

  const afterFirst = await OutboxEvent.findById(event._id);
  assert.equal(afterFirst.status, "pending");
  assert.equal(afterFirst.attempts, 1);
  assert.ok(afterFirst.nextRunAt.getTime() > Date.now());
  assert.match(afterFirst.lastError, /Unknown OutboxEvent type/);

  // Force nextRunAt to the past to simulate retry time arriving
  afterFirst.nextRunAt = new Date(Date.now() - 1000);
  await afterFirst.save();

  // Attempt 2 -> exhausted -> failed
  const secondClaim = await claimNextOutboxEvent();
  const secondResult = await processOutboxEvent(secondClaim);
  assert.equal(secondResult.ok, false);
  assert.equal(secondResult.failed, true);

  const afterSecond = await OutboxEvent.findById(event._id);
  assert.equal(afterSecond.status, "failed");
  assert.equal(afterSecond.attempts, 2);
  assert.equal(afterSecond.lockedUntil, null);
});
