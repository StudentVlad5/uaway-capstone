import vm from "node:vm";
import { readFileSync as read } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { getBookingAvailability } from "../src/helper/eventBookingPolicy.js";
import { resolveEventDateRange } from "../src/helper/eventDateRange.js";
let pipeline;
const mocks = {
  ServiceCategories: {
    find: () => ({ select: () => ({ lean: async () => [] }) }),
  },
  ActiveEvents: {
    aggregate: async (p) => {
      pipeline = p;
      return [];
    },
  },
  EventSchedule: {
    find: () => ({ populate: () => ({ lean: async () => [] }) }),
  },
  mergeRealAndVirtualEvents: () => [],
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
test("numeric limits used by EventsPage are accepted", async () => {
  const src = read("../frontend/app/[locale]/events/page.tsx", "utf8");
  const calls = [
    ...src.matchAll(
      /getPublicActiveEvents\(\s*(?:\{\s*page:\s*\d+\s*,\s*limit:\s*(\d+)|1,\s*(\d+))/g,
    ),
  ];
  assert.ok(calls.length, "update fixture for new client");
  for (const match of calls) {
    const limit = match[1] ?? match[2];
    const res = await request({ page: "1", filter: "active", limit });
    assert.equal(
      res.code,
      200,
      JSON.stringify({ limit, status: res.code, body: res.body }),
    );
  }
});
test("archive predicate survives search", async () => {
  const res = await request({ filter: "archived", search: "Yoga" });
  assert.equal(res.code, 200);
  const match = JSON.stringify(pipeline.filter((s) => s.$match));
  assert.match(match, /endsAtUtc/);
  assert.match(match, /archived/);
  assert.match(match, /Yoga/);
});
test("literal bracket in search does not cause HTTP 500", async () => {
  assert.equal((await request({ filter: "archived", search: "[" })).code, 200);
});
test("virtual DST gap closes booking", () => {
  const slot = {
    isVirtual: true,
    status: "active",
    date: "2027-03-28",
    time: "02:30",
    timezone: "Europe/Amsterdam",
    seats: 4,
  };
  assert.equal(
    getBookingAvailability(slot, 0).bookingClosedReason,
    "INVALID_EVENT_TIME",
  );
});
