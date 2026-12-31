import test from "node:test";
import assert from "node:assert/strict";

import {
  toSpecialistRequestDTO,
  serializeRequestForUser,
  deriveDispatchStatus,
} from "../src/helper/serviceRequestSerializer.js";

const specialistIds = new Set(["spec-1"]);

const baseRequest = {
  _id: "request-1",
  requestCode: "REQ-001",
  title: "Repair",
  description: "Fix leaking pipe",
  category: "plumbing",
  urgency: "urgent_now",
  scheduledDate: new Date("2026-12-30T10:00:00.000Z"),
  currency: "EUR",
  assignedSpecialist: "spec-1",
  currentOfferSpecialist: "spec-1",
  location: {
    city: "Amsterdam",
    address: "Test address 12",
  },
  clientContact: {
    name: "Test Client",
    phone: "+31000000000",
  },
  dispatchHistory: [],
};

test("Pending offer hides client contacts and preserves edit fields", () => {
  const result = toSpecialistRequestDTO(
    {
      ...baseRequest,
      status: "searching",
      assignedSpecialist: null,
    },
    specialistIds,
  );

  assert.equal(result.clientContact, undefined);
  assert.equal(result.location, undefined);
  assert.equal(result.city, "Amsterdam");
  assert.equal(result.urgency, "urgent_now");
  assert.ok(result.scheduledDate);
  assert.equal(result.currency, "EUR");
  assert.equal(result.myOutcome, "pending");
});

test("Accepted specialist receives contacts and address", () => {
  const result = toSpecialistRequestDTO(
    { ...baseRequest, status: "accepted" },
    specialistIds,
  );

  assert.equal(result.clientContact.phone, baseRequest.clientContact.phone);
  assert.equal(result.location.address, baseRequest.location.address);
});

test("Other specialist cannot see contacts", () => {
  const result = toSpecialistRequestDTO(
    { ...baseRequest, status: "accepted" },
    new Set(["spec-2"]),
  );

  assert.equal(result.clientContact, undefined);
  assert.equal(result.location, undefined);
});

test("Cancelled request hides contacts", () => {
  const result = toSpecialistRequestDTO(
    { ...baseRequest, status: "cancelled" },
    specialistIds,
  );

  assert.equal(result.clientContact, undefined);
  assert.equal(result.location, undefined);
});

test("serializeRequestForUser returns full object for admin and DTO for seller", () => {
  const adminView = serializeRequestForUser(
    { ...baseRequest, status: "searching", assignedSpecialist: null },
    { role: "admin" },
    [],
  );
  assert.equal(adminView.clientContact.phone, baseRequest.clientContact.phone);

  const sellerView = serializeRequestForUser(
    { ...baseRequest, status: "searching", assignedSpecialist: null },
    { role: "seller" },
    ["spec-1"],
  );
  assert.equal(sellerView.clientContact, undefined);
});

test("UAW-801: business statuses override stale dispatchStatus FAILED", () => {
  assert.equal(
    deriveDispatchStatus({ status: "searching", dispatchStatus: "FAILED" }),
    "FAILED",
  );
  assert.equal(
    deriveDispatchStatus({
      status: "searching",
      dispatchHistory: [
        { outcome: "pending", delivery: { emailStatus: "skipped" } },
      ],
    }),
    "DISPATCHED",
  );
  assert.equal(
    deriveDispatchStatus({ status: "accepted", dispatchStatus: "FAILED" }),
    "DISPATCHED",
  );
  assert.equal(
    deriveDispatchStatus({ status: "in_progress", dispatchStatus: "FAILED" }),
    "DISPATCHED",
  );
  assert.equal(
    deriveDispatchStatus({ status: "completed", dispatchStatus: "FAILED" }),
    "DISPATCHED",
  );
  assert.equal(
    deriveDispatchStatus({ status: "cancelled", dispatchStatus: "FAILED" }),
    "CANCELLED",
  );
  assert.equal(
    deriveDispatchStatus({ status: "no_masters", dispatchStatus: "FAILED" }),
    "NO_MATCH",
  );
});
