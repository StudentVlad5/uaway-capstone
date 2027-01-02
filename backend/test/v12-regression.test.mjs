import vm from "node:vm";
import { readFileSync as read } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { getBookingAvailability } from "../src/helper/eventBookingPolicy.js";
import { resolveEventDateRange } from "../src/helper/eventDateRange.js";

const mocks = {
  ServiceCategories: {
    find: () => ({ select: () => ({ lean: async () => [] }) }),
  },
  ActiveEvents: {
    aggregate: async () => {
      return [];
    },
  },
  EventSchedule: {
    find: () => ({ populate: () => ({ lean: async () => [] }) }),
  },
  getBookingAvailability,
  mergeRealAndVirtualEvents: (rows) => rows,
  resolveEventDateRange,
};
const mod = new vm.SourceTextModule(
  read("src/controllers/publicDetails.controller.js", "utf8"),
);
await mod.link(() => {
  const names =
    "default ServiceCategories ProductCategories ActiveEvents EventSchedule mergeRealAndVirtualEvents parseVirtualEventId isValidOccurrence getBookingAvailability calculateBayesianScore calculatePriceScore calculateCompositeScore getGlobalMeanRating resolveDurationMinutes resolveEventDateRange".split(
      " ",
    );
  return new vm.SyntheticModule(names, function () {
    for (const n of names) this.setExport(n, mocks[n]);
  });
});
await mod.evaluate();
async function request(query) {
  const res = {
    code: 200,
    status(n) {
      this.code = n;
      return this;
    },
    json(body) {
      this.body = body;
    },
  };
  await mod.namespace.gePublicActiveEvents({ query }, res);
  return res;
}
import { resolveDurationMinutes } from "../src/helper/eventDuration.js";
test("duration falls back to parent for invalid values", () => {
  for (const durationMinutes of [0, 1.5, 10081, null])
    assert.equal(
      resolveDurationMinutes({ durationMinutes }, { durationMinutes: 90 }),
      90,
    );
});
test("250 records: API returns 100 + 100 + 50 distinct IDs", async () => {
  const rows = Array.from({ length: 250 }, (_, i) => ({
    _id: String(i),
    status: "active",
    seats: 3,
    startsAtUtc: "2030-01-01T10:00:00Z",
  }));
  const old = mocks.ActiveEvents.aggregate;
  mocks.ActiveEvents.aggregate = async () => rows;
  try {
    const ids = new Set();
    for (const page of [1, 2, 3]) {
      const r = await request({ page, limit: 100, filter: "active" });
      assert.equal(r.code, 200, JSON.stringify(r.body.message));
      assert.equal(r.body.pagination.totalPages, 3);
      assert.equal(r.body.data.length, page === 3 ? 50 : 100);
      for (const e of r.body.data) ids.add(e._id);
    }
    assert.equal(ids.size, 250);
  } finally {
    mocks.ActiveEvents.aggregate = old;
  }
});
for (const [label, query] of [
  ["overlong search", { search: "a".repeat(81) }],
  ["non-string search", { search: ["Yoga", "Dance"] }],
  ["unknown filter", { filter: "actvie" }],
  [
    "reversed dates",
    { filter: "active", from: "2030-01-15", to: "2030-01-01" },
  ],
])
  test("proposed API contract: reject " + label, async () => {
    const r = await request(query);
    assert.equal(r.code, 400);
  });
