import test from "node:test";
import assert from "node:assert/strict";
import {
  canTransitionServiceRequest,
  escapeRegex,
  parsePagination,
  buildSafeSearchRegex,
} from "../src/helper/serviceRequestState.js";

test("allowed transitions work", () => {
  assert.equal(canTransitionServiceRequest("searching", "accepted"), true);
  assert.equal(canTransitionServiceRequest("accepted", "in_progress"), true);
  assert.equal(canTransitionServiceRequest("in_progress", "completed"), true);
  assert.equal(canTransitionServiceRequest("searching", "cancelled"), true);
});

test("invalid transitions are blocked", () => {
  assert.equal(canTransitionServiceRequest("completed", "searching"), false);
  assert.equal(canTransitionServiceRequest("cancelled", "accepted"), false);
  assert.equal(canTransitionServiceRequest("searching", "completed"), false);
  assert.equal(canTransitionServiceRequest("no_masters", "accepted"), false);
});

test("escapeRegex escapes special characters", () => {
  assert.equal(escapeRegex("a+b(c)?[d]"), "a\\+b\\(c\\)\\?\\[d\\]");
});

test("parsePagination clamps bounds safely", () => {
  assert.deepEqual(parsePagination({ page: -3, limit: 500 }), {
    page: 1,
    limit: 100,
    skip: 0,
  });
  assert.deepEqual(parsePagination({ page: 2, limit: 10 }), {
    page: 2,
    limit: 10,
    skip: 10,
  });
});

test("buildSafeSearchRegex rejects overly long queries", () => {
  const res = buildSafeSearchRegex("a".repeat(81));
  assert.equal(res.regex, null);
  assert.ok(res.error);
});
