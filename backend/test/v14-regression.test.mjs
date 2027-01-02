/* global setImmediate */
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
import { stripTypeScriptTypes } from "node:module";
for (const q of [{ from: "2099-01-01" }, { to: "2000-01-01" }]) {
  test("controller accepts " + JSON.stringify(q), async () => {
    assert.ok(resolveEventDateRange(q).rangeStart);
    assert.equal((await request({ filter: "active", ...q })).code, 200);
  });
}
const tick = () => new Promise((r) => setImmediate(r));
const docStub = {
  visibilityState: "visible",
  addEventListener: () => {},
  removeEventListener: () => {},
};
globalThis.document ??= docStub;

async function harness(api) {
  const slots = [];
  let i = 0,
    cleanups = [];
  const stubs = {
    IActiveEvent: null,
    default: {
      isCancel: (err) =>
        err?.name === "CanceledError" || err?.code === "ERR_CANCELED",
      isAxiosError: (err) => Boolean(err?.isAxiosError),
    },
    useCallback: (fn) => fn,
    useRef(current) {
      return (slots[i++] ??= { current });
    },
    useState(x) {
      const k = i++;
      if (!(k in slots)) slots[k] = x;
      return [slots[k], (v) => (slots[k] = v)];
    },
    useEffect(f) {
      const fn = f();
      if (typeof fn === "function") cleanups.push(fn);
    },
    format: (d) => d,
    startOfMonth: (d) => d,
    endOfMonth: (d) => d,
    startOfWeek: (d) => d,
    endOfWeek: (d) => d,
    getPublicActiveEvents: api,
  };
  const source = read("../frontend/helper/useCalendarEvents.ts", "utf8");
  const h = new vm.SourceTextModule(stripTypeScriptTypes(source));
  await h.link(
    () =>
      new vm.SyntheticModule(Object.keys(stubs), function () {
        for (const [k, v] of Object.entries(stubs)) this.setExport(k, v);
      }),
  );
  await h.evaluate();
  return {
    slots,
    view(key) {
      i = 0;
      h.namespace.useCalendarEvents(key);
    },
  };
}

const result = (key) => ({ data: [key], pagination: { totalPages: 1 } });
test("250 events collected", async () => {
  const h = await harness(async ({ page }) => ({
    data: Array.from(
      { length: page === 3 ? 50 : 100 },
      (_, i) => 100 * (page - 1) + i + 1,
    ),
    pagination: { totalPages: 3 },
  }));
  h.view("A");
  await tick();
  assert.equal(h.slots[0].length, 250);
  assert.equal(h.slots[0][249], 250);
});
async function back() {
  let finish;
  const h = await harness(({ from }) =>
    from === "A"
      ? Promise.resolve(result("A"))
      : new Promise((r) => (finish = r)),
  );
  h.view("A");
  await tick();
  h.view("B");
  h.view("A");
  const loading = h.slots[1];
  finish(result("B"));
  await tick();
  return { loading, last: h.slots[0][0] };
}
test("cached A clears loading", async () =>
  assert.equal((await back()).loading, false));
test("late B cannot overwrite cached A", async () =>
  assert.equal((await back()).last, "A"));
