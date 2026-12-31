import test from "node:test";
import assert from "node:assert/strict";
import { canReserve } from "../src/helper/orderPolicy.js";

test("canReserve allows future active slot", () => {
  const future = new Date(Date.now() + 60 * 60 * 1000);
  assert.equal(canReserve({ status: "active", startsAtUtc: future }), true);
});

test("canReserve rejects started or past slot", () => {
  const past = new Date(Date.now() - 60 * 1000);
  assert.equal(canReserve({ status: "active", startsAtUtc: past }), false);
});

test("canReserve rejects inactive slot even in the future", () => {
  const future = new Date(Date.now() + 60 * 60 * 1000);
  assert.equal(canReserve({ status: "cancelled", startsAtUtc: future }), false);
});

test("canReserve rejects slot without startsAtUtc", () => {
  assert.equal(canReserve({ status: "active", startsAtUtc: null }), false);
  assert.equal(canReserve({ status: "active" }), false);
});
