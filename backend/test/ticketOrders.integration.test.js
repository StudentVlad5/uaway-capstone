import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import Order from "../src/models/orders.model.js";
import { Events } from "../src/models/event.model.js";
import { ActiveEvents } from "../src/models/activeEvents.model.js";
import { createOrder } from "../src/controllers/orders.controller.js";
import { updateTicketOrderStatus } from "../src/controllers/ticketOrderCabinet.controller.js";

import {
  connectTestDatabase,
  disconnectAndDropTestDatabase,
} from "./testDatabase.js";

function mockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
    sendStatus(code) {
      this.statusCode = code;
      return this;
    },
  };
  return res;
}

const adminUser = { _id: new mongoose.Types.ObjectId(), role: "admin" };

before(async () => {
  await connectTestDatabase();
  await Promise.all([Order.init(), Events.init(), ActiveEvents.init()]);
});

after(async () => {
  await disconnectAndDropTestDatabase();
});

beforeEach(async () => {
  await Promise.all([
    Order.deleteMany({}),
    ActiveEvents.deleteMany({}),
    Events.deleteMany({}),
  ]);
});

async function seedEvent({ seats = 5, price = 25 } = {}) {
  const event = await Events.create({
    title: {
      uk: "Тестова подія",
      en: "Test event",
      nl: "Testevenement",
      de: "Testveranstaltung",
      pl: "Wydarzenie testowe",
    },
    description: {
      uk: "Опис тестової події",
      en: "Test event description",
      nl: "Beschrijving van testevenement",
      de: "Beschreibung der Testveranstaltung",
      pl: "Opis wydarzenia testowego",
    },
    article_event: `TEST-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    specialistId: new mongoose.Types.ObjectId(),
    durationMinutes: 120,
    rating: 5,
    category: "workshop",
    author: adminUser._id,
  });

  const activeEvent = await ActiveEvents.create({
    eventId: event._id,
    date: (() => { const d = new Date(); d.setUTCDate(d.getUTCDate() + 30); d.setUTCHours(0, 0, 0, 0); return d; })(),
    time: "18:00",
    price,
    seats,
    booking: 0,
    vacancies: seats,
    location: { city: "Amsterdam", address: "Test street 1" },
    status: "active",
    type: "location",
  });

  return { event, activeEvent };
}

test("new -> reject returns seats once, repeated reject is idempotent, reject -> accept is 409", async () => {
  const { activeEvent } = await seedEvent({ seats: 5 });

  // 1. Створюємо замовлення на 2 місця
  const createRes = mockRes();
  await createOrder(
    {
      body: {
        activeEventID: String(activeEvent._id),
        bookingSeats: 2,
        userName: "Test User",
        userEmail: "test@example.com",
      },
    },
    createRes,
  );
  assert.equal(createRes.statusCode, 201, JSON.stringify(createRes.body));
  const orderId = createRes.body._id;

  let slot = await ActiveEvents.findById(activeEvent._id).lean();
  assert.equal(slot.booking, 2);
  assert.equal(slot.vacancies, 3);

  // 2. Переводимо в reject -> місця мають повернутися
  const rejectRes1 = mockRes();
  await updateTicketOrderStatus(
    {
      params: { id: String(orderId) },
      body: { status: "reject" },
      user: adminUser,
    },
    rejectRes1,
    (err) => {
      throw err;
    },
  );
  assert.equal(rejectRes1.statusCode, 200);
  assert.equal(rejectRes1.body.order.status, "reject");

  slot = await ActiveEvents.findById(activeEvent._id).lean();
  assert.equal(slot.booking, 0);
  assert.equal(slot.vacancies, 5);

  // 3. Повторний reject -> ідемпотентний, місця НЕ повертаються вдруге
  const rejectRes2 = mockRes();
  await updateTicketOrderStatus(
    {
      params: { id: String(orderId) },
      body: { status: "reject" },
      user: adminUser,
    },
    rejectRes2,
    (err) => {
      throw err;
    },
  );
  assert.equal(rejectRes2.statusCode, 200);

  slot = await ActiveEvents.findById(activeEvent._id).lean();
  assert.equal(slot.booking, 0);
  assert.equal(slot.vacancies, 5);

  // 4. reject -> accept заборонено (409)
  const acceptRes = mockRes();
  await updateTicketOrderStatus(
    {
      params: { id: String(orderId) },
      body: { status: "accept" },
      user: adminUser,
    },
    acceptRes,
    (err) => {
      throw err;
    },
  );
  assert.equal(acceptRes.statusCode, 409);
  assert.equal(acceptRes.body.code, "INVALID_STATUS_TRANSITION");
});

test("two concurrent rejections release seats only once", async () => {
  const { activeEvent } = await seedEvent({ seats: 4 });

  const createRes = mockRes();
  await createOrder(
    {
      body: {
        activeEventID: String(activeEvent._id),
        bookingSeats: 2,
        userName: "Concurrent User",
        userEmail: "conc@example.com",
      },
    },
    createRes,
  );
  assert.equal(createRes.statusCode, 201);
  const orderId = String(createRes.body._id);

  const resA = mockRes();
  const resB = mockRes();

  await Promise.all([
    updateTicketOrderStatus(
      { params: { id: orderId }, body: { status: "reject" }, user: adminUser },
      resA,
      (err) => {
        throw err;
      },
    ),
    updateTicketOrderStatus(
      { params: { id: orderId }, body: { status: "reject" }, user: adminUser },
      resB,
      (err) => {
        throw err;
      },
    ),
  ]);

  const slot = await ActiveEvents.findById(activeEvent._id).lean();
  assert.equal(slot.booking, 0);
  assert.equal(slot.vacancies, 4);
});

test("two concurrent bookings for the last seat: only one succeeds", async () => {
  const { activeEvent } = await seedEvent({ seats: 1 });

  const res1 = mockRes();
  const res2 = mockRes();

  await Promise.all([
    createOrder(
      {
        body: {
          activeEventID: String(activeEvent._id),
          bookingSeats: 1,
          userName: "Buyer One",
          userEmail: "one@example.com",
        },
      },
      res1,
    ),
    createOrder(
      {
        body: {
          activeEventID: String(activeEvent._id),
          bookingSeats: 1,
          userName: "Buyer Two",
          userEmail: "two@example.com",
        },
      },
      res2,
    ),
  ]);

  const codes = [res1.statusCode, res2.statusCode].sort();
  assert.deepEqual(codes, [201, 400]);

  const slot = await ActiveEvents.findById(activeEvent._id).lean();
  assert.equal(slot.booking, 1);
  assert.equal(slot.vacancies, 0);
});
