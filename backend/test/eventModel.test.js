import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import { Events } from "../src/models/event.model.js";

const localizedText = {
  uk: "Тестова подія",
  en: "Test event",
  nl: "Testevenement",
  de: "Testveranstaltung",
  pl: "Wydarzenie testowe",
};

function createEvent(overrides = {}) {
  return new Events({
    title: localizedText,
    description: localizedText,
    article_event: "TEST-001",
    specialistId: new mongoose.Types.ObjectId(),
    author: new mongoose.Types.ObjectId(),
    category: "workshop",
    rating: 5,
    durationMinutes: 90,
    images: [],
    ...overrides,
  });
}

test("Event accepts numeric duration without legacy field", () => {
  const event = createEvent();
  const error = event.validateSync();
  assert.equal(error, undefined);
});

test("Event rejects zero duration", () => {
  const event = createEvent({ durationMinutes: 0 });
  const error = event.validateSync();
  assert.ok(error?.errors?.durationMinutes);
});

test("Event rejects fractional duration", () => {
  const event = createEvent({ durationMinutes: 1.5 });
  const error = event.validateSync();
  assert.ok(error?.errors?.durationMinutes);
});

test("Event rejects excessive duration", () => {
  const event = createEvent({ durationMinutes: 10081 });
  const error = event.validateSync();
  assert.ok(error?.errors?.durationMinutes);
});
