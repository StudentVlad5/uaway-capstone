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
test("impossible date must not silently roll over to March", async () => {
  const r = await request({
    filter: "active",
    from: "2030-02-30",
    to: "2030-03-05",
  });
  assert.equal(r.code, 400);
});
for (const filter of ["active", "all", "archived"]) {
  test(
    filter + " explicit range reaches materialized event query",
    async () => {
      let stages;
      const old = mocks.ActiveEvents.aggregate;
      mocks.ActiveEvents.aggregate = async (p) => {
        stages = p;
        return [];
      };
      try {
        const from = "2030-01-15",
          to = "2030-01-31";
        const r = await request({ filter, from, to });
        assert.equal(r.code, 200);
        const match = JSON.stringify(stages.filter((s) => s.$match));
        assert.ok(match.includes(from) && match.includes(to), match);
      } finally {
        mocks.ActiveEvents.aggregate = old;
      }
    },
  );
}
