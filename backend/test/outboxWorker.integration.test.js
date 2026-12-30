import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import ServiceRequest from "../src/models/serviceRequest.model.js";

import OutboxEvent from "../src/models/outboxEvent.model.js";
import {
  claimNextOutboxEvent,
  processOutboxEvent,
  claimOutboxEvent,
  markOutboxProcessed,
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

test("stale Outbox worker with outdated lockOwner cannot mark event processed", async () => {
  const staleEvent = await OutboxEvent.create({
    type: "SERVICE_REQUEST_DISPATCH",
    payload: { requestId: new mongoose.Types.ObjectId().toString() },
    status: "processing",
    attempts: 1,
    maxAttempts: 5,
    lockedUntil: new Date(Date.now() - 10_000),
    lockOwner: "worker-old",
  });

  // New worker reclaims the expired lock
  const reclaimed = await claimOutboxEvent({
    eventId: staleEvent._id,
    owner: "worker-new",
  });
  assert.ok(reclaimed);
  assert.equal(reclaimed.lockOwner, "worker-new");

  // Old worker tries to mark its stale copy as processed
  const oldUpdated = await markOutboxProcessed(staleEvent);
  assert.equal(oldUpdated, false);

  const inDb = await OutboxEvent.findById(staleEvent._id);
  assert.equal(inDb.status, "processing");
  assert.equal(inDb.lockOwner, "worker-new");
});

test("claimOutboxEvent ignores events that already exhausted maxAttempts", async () => {
  const exhausted = await OutboxEvent.create({
    type: "SERVICE_REQUEST_DISPATCH",
    payload: { requestId: new mongoose.Types.ObjectId().toString() },
    status: "processing",
    attempts: 5,
    maxAttempts: 5,
    lockedUntil: new Date(Date.now() - 10_000),
    lockOwner: "worker-old",
  });

  const claimed = await claimOutboxEvent({ eventId: exhausted._id });
  assert.equal(claimed, null);
});

test("concurrent claimOutboxEvent by immediate trigger and worker allows only one", async () => {
  const event = await OutboxEvent.create({
    type: "SERVICE_REQUEST_DISPATCH",
    payload: { requestId: new mongoose.Types.ObjectId().toString() },
    status: "pending",
    nextRunAt: new Date(Date.now() - 1000),
  });

  const [immediate, scheduled] = await Promise.all([
    claimOutboxEvent({ eventId: event._id, owner: "immediate" }),
    claimNextOutboxEvent(new Date(), "worker"),
  ]);

  const winners = [immediate, scheduled].filter(Boolean);
  assert.equal(winners.length, 1);
});

test("processOutboxEvent returns event to pending (retry) when ServiceRequest dispatch lock is held by another worker", async () => {
  const lockedRequest = await ServiceRequest.create({
    client: new mongoose.Types.ObjectId(),
    category: "plumber",
    title: "Locked dispatch test",
    description: "Request currently locked by another dispatch worker.",
    clientContact: { name: "Test Client", phone: "+31612345678" },
    location: {
      address: "Damrak 1",
      city: "Amsterdam",
      lat: 52.3738,
      lng: 4.891,
    },
    status: "searching",
    dispatchLockOwner: "other-worker",
    dispatchLockUntil: new Date(Date.now() + 60_000),
    idempotencyKey: `lock_retry_${Date.now()}`,
  });

  const event = await OutboxEvent.create({
    type: "SERVICE_REQUEST_DISPATCH",
    payload: { requestId: String(lockedRequest._id) },
    status: "pending",
    maxAttempts: 5,
    nextRunAt: new Date(Date.now() - 1000),
  });

  const claimed = await claimNextOutboxEvent();
  const result = await processOutboxEvent(claimed);

  // Must NOT be marked processed while locked
  assert.equal(result.ok, false);

  const after = await OutboxEvent.findById(event._id);
  assert.equal(after.status, "pending");
  assert.equal(after.attempts, 1);
  assert.ok(after.nextRunAt instanceof Date);
  assert.ok(after.nextRunAt.getTime() > Date.now());
  assert.equal(after.processedAt ?? null, null);
});
