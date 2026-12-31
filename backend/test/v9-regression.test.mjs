import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
async function load(path, mocks) {
  const mod = new vm.SourceTextModule(readFileSync(path, "utf8"));
  await mod.link((name) => {
    const values = mocks[name];
    return new vm.SyntheticModule(Object.keys(values), function () {
      for (const [key, val] of Object.entries(values)) this.setExport(key, val);
    });
  });
  await mod.evaluate();
  return mod.namespace;
}
test("cleanup must not fail a request if worker already processed its event", async () => {
  const event = {
    _id: "e",
    type: "SERVICE_REQUEST_DISPATCH",
    payload: { requestId: "r" },
  };
  const writes = [];
  const outbox = {
    find: () => ({ select: () => ({ lean: async () => [event] }) }),
    updateMany: async () => ({ matchedCount: 0, modifiedCount: 0 }),
    findOneAndUpdate: () => ({ lean: async () => null }),
    updateOne: async () => ({ modifiedCount: 0 }),
  };
  const mongoose = {
    connection: {
      transaction: async (fn) => fn({}),
    },
  };
  const api = await load("src/services/outbox.service.js", {
    "node:crypto": { default: {} },
    mongoose: { default: mongoose },
    "../models/outboxEvent.model.js": { default: outbox },
    "../models/serviceRequest.model.js": {
      default: { updateOne: async (...args) => writes.push(args) },
    },
    "../queues/serviceDispatch.queue.js": { dispatchToNextCandidate: () => {} },
  });
  await api.finalizeExhaustedEvents();
  assert.equal(writes.length, 0);
});
test("virtual occurrence retains schedule timezone", async () => {
  const date = new Date("2027-01-15T00:00:00Z");
  const api = await load("src/helper/scheduleHelpers.js", {
    rrule: { default: { rrulestr: () => ({ between: () => [date] }) } },
    "./eventDuration.js": {
      resolveDurationMinutes: (schedule, parentEvent) =>
        schedule?.durationMinutes ?? parentEvent?.durationMinutes ?? 120,
    },
  });
  const [slot] = api.expandScheduleInRange(
    {
      _id: "s",
      startDate: date,
      isActive: true,
      rrule: "FREQ=DAILY",
      time: "10:00",
      timezone: "Europe/Kyiv",
    },
    date,
    date,
  );
  assert.equal(slot.timezone, "Europe/Kyiv");
});
