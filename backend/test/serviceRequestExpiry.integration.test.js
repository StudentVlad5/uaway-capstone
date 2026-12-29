import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import ServiceRequest from "../src/models/serviceRequest.model.js";
import { acceptOfferAtomically } from "../src/services/serviceRequest.service.js";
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

async function seedSearchingRequest({ expiresAt }) {
  const clientId = new mongoose.Types.ObjectId();
  const specialistId = new mongoose.Types.ObjectId();
  const jti = `jti_${new mongoose.Types.ObjectId()}`;

  const request = await ServiceRequest.create({
    client: clientId,
    dispatchMode: "direct",
    currentOfferSpecialist: specialistId,
    currentOfferExpiresAt: expiresAt,
    category: "plumbing",
    title: "Fix leaking kitchen sink",
    description: "Water is dripping under the kitchen sink cabinet.",
    location: {
      city: "Amsterdam",
      address: "Damrak 1",
      lat: 52.3702,
      lng: 4.8952,
    },
    clientContact: {
      name: "Test Client",
      phone: "+31600000000",
    },
    status: "searching",
    dispatchHistory: [
      {
        specialist: specialistId,
        offerTokenJti: jti,
        offeredAt: new Date(Date.now() - 5 * 60 * 1000),
        expiresAt,
        outcome: "pending",
        matchScore: 95,
      },
    ],
  });

  const specialist = {
    _id: specialistId,
    performanceMetrics: { riskScore: 2 },
  };
  const attempt = {
    matchScore: 95,
  };

  return { request, specialist, attempt, jti };
}

test("acceptOfferAtomically rejects an expired offer with 409", async () => {
  const { request, specialist, attempt, jti } = await seedSearchingRequest({
    expiresAt: new Date(Date.now() - 60 * 1000),
  });

  await assert.rejects(
    () =>
      acceptOfferAtomically({
        requestId: request._id,
        specialist,
        attempt,
        offerTokenJti: jti,
        responseChannel: "web_cabinet",
      }),
    (err) => {
      assert.equal(err.status, 409);
      assert.equal(err.code, "OFFER_ALREADY_ANSWERED_OR_EXPIRED");
      return true;
    },
  );

  const unchanged = await ServiceRequest.findById(request._id);
  assert.equal(unchanged.status, "searching");
  assert.equal(unchanged.assignedSpecialist, null);
  assert.equal(unchanged.dispatchHistory[0].outcome, "pending");
});

test("acceptOfferAtomically accepts a valid non-expired offer", async () => {
  const { request, specialist, attempt, jti } = await seedSearchingRequest({
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  const { updated } = await acceptOfferAtomically({
    requestId: request._id,
    specialist,
    attempt,
    offerTokenJti: jti,
    responseChannel: "web_cabinet",
  });

  assert.equal(updated.status, "accepted");
  assert.equal(String(updated.assignedSpecialist), String(specialist._id));
  assert.equal(updated.currentOfferSpecialist, null);
  assert.equal(updated.currentOfferExpiresAt, null);
  assert.equal(updated.dispatchHistory[0].outcome, "accepted");
  assert.equal(updated.dispatchHistory[0].responseChannel, "web_cabinet");
  assert.ok(updated.acceptedAt instanceof Date);
});
