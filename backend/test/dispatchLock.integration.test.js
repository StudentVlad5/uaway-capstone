import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import crypto from "crypto";
import ServiceRequest from "../src/models/serviceRequest.model.js";

const TEST_MONGO_URI =
  process.env.TEST_MONGODB_URI ||
  "mongodb://127.0.0.1:27017/uaway_test?replicaSet=rs0&directConnection=true";

const DISPATCH_LOCK_MS = 60 * 1000;

async function acquireLock(requestId, lockOwner) {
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
    { $set: { dispatchLockUntil: lockUntil, dispatchLockOwner: lockOwner } },
    { new: true },
  );
}

async function releaseLock(requestId, lockOwner) {
  return ServiceRequest.updateOne(
    { _id: requestId, dispatchLockOwner: lockOwner },
    { $set: { dispatchLockUntil: null, dispatchLockOwner: null } },
  );
}

before(async () => {
  await mongoose.connect(TEST_MONGO_URI);
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await ServiceRequest.deleteMany({});
});

async function seedRequest(overrides = {}) {
  return ServiceRequest.create({
    client: new mongoose.Types.ObjectId(),
    category: "plumber",
    title: "Test leak fix",
    description: "Need a plumber to fix a kitchen sink leak quickly.",
    clientContact: { name: "Test Client", phone: "+31612345678" },
    location: {
      address: "Damrak 1",
      city: "Amsterdam",
      lat: 52.3738,
      lng: 4.891,
    },
    status: "searching",
    idempotencyKey: `test_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
    ...overrides,
  });
}

test("only one of two concurrent workers can acquire the dispatch lock", async () => {
  const reqDoc = await seedRequest();

  const [lockA, lockB] = await Promise.all([
    acquireLock(reqDoc._id, "worker-A"),
    acquireLock(reqDoc._id, "worker-B"),
  ]);

  const acquired = [lockA, lockB].filter(Boolean);
  assert.equal(acquired.length, 1);

  const saved = await ServiceRequest.findById(reqDoc._id).lean();
  assert.ok(["worker-A", "worker-B"].includes(saved.dispatchLockOwner));
  assert.ok(saved.dispatchLockUntil > new Date());
});

test("a stale or foreign worker cannot release another worker's lock", async () => {
  const reqDoc = await seedRequest();

  const lockA = await acquireLock(reqDoc._id, "worker-A");
  assert.ok(lockA);

  // Чужий worker намагається зняти lock
  await releaseLock(reqDoc._id, "worker-B");

  let saved = await ServiceRequest.findById(reqDoc._id).lean();
  assert.equal(saved.dispatchLockOwner, "worker-A");
  assert.ok(saved.dispatchLockUntil);

  // Справжній власник знімає lock
  await releaseLock(reqDoc._id, "worker-A");

  saved = await ServiceRequest.findById(reqDoc._id).lean();
  assert.equal(saved.dispatchLockOwner, null);
  assert.equal(saved.dispatchLockUntil, null);
});

test("an expired lock can be recovered by a new worker", async () => {
  const reqDoc = await seedRequest({
    dispatchLockOwner: "crashed-worker",
    dispatchLockUntil: new Date(Date.now() - 5000), // прострочений на 5 с
  });

  const recovered = await acquireLock(reqDoc._id, "worker-new");
  assert.ok(recovered);
  assert.equal(recovered.dispatchLockOwner, "worker-new");
});
