import test from "node:test";
import assert from "node:assert/strict";
import {
  computeEventUtcBounds,
  parseEventTime,
} from "../src/helper/eventDateTime.js";

test("parseEventTime parses valid HH:mm strings", () => {
  assert.deepEqual(parseEventTime("00:00"), { hours: 0, minutes: 0 });
  assert.deepEqual(parseEventTime("18:30"), { hours: 18, minutes: 30 });
  assert.deepEqual(parseEventTime("23:59"), { hours: 23, minutes: 59 });
});

test("Amsterdam winter time converts correctly", () => {
  const result = computeEventUtcBounds({
    date: "2026-01-15",
    time: "12:00",
    timezone: "Europe/Amsterdam",
    durationMinutes: 90,
  });

  assert.equal(result.startsAtUtc.toISOString(), "2026-01-15T11:00:00.000Z");
  assert.equal(result.endsAtUtc.toISOString(), "2026-01-15T12:30:00.000Z");
});

test("Amsterdam summer time converts correctly", () => {
  const result = computeEventUtcBounds({
    date: "2026-07-15",
    time: "12:00",
    timezone: "Europe/Amsterdam",
  });

  assert.equal(result.startsAtUtc.toISOString(), "2026-07-15T10:00:00.000Z");
});

test("Rejects invalid time values", () => {
  for (const time of ["25:90", "24:00", "12:60", "xx:yy", "-1:30"]) {
    assert.throws(() =>
      computeEventUtcBounds({
        date: "2026-01-15",
        time,
      }),
    );
  }
});

test("Rejects nonexistent local DST time", () => {
  assert.throws(() =>
    computeEventUtcBounds({
      date: "2026-03-29",
      time: "02:30",
      timezone: "Europe/Amsterdam",
    }),
  );
});

test("Supports events crossing midnight", () => {
  const result = computeEventUtcBounds({
    date: "2026-01-15",
    time: "23:30",
    timezone: "Europe/Amsterdam",
    durationMinutes: 120,
  });

  assert.equal(result.endsAtUtc.toISOString(), "2026-01-16T00:30:00.000Z");
});
