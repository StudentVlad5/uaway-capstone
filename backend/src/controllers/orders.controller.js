import {
  canReserve,
  seatCount,
  adjustSeats,
  orderQuery,
} from "../helper/orderPolicy.js";
import mongoose from "mongoose";
import Order from "../models/orders.model.js";
import { ActiveEvents } from "../models/activeEvents.model.js";
import { EventSchedule } from "../models/eventSchedule.js";
import {
  parseVirtualEventId,
  isValidOccurrence,
} from "../helper/scheduleHelpers.js";
import { resolveDurationMinutes } from "../helper/eventDuration.js";

const MAX_MATERIALIZE_RETRIES = 3;

function isScheduleSlotDuplicateError(err) {
  return (
    err?.code === 11000 &&
    (err?.keyPattern?.scheduleId ||
      err?.keyPattern?.dateKey ||
      String(err?.message || "").includes("scheduleId_1_dateKey_1"))
  );
}
/**
 * POST /orders
 * Create a booking order. Lazily materializes virtual schedule occurrences
 * into real ActiveEvent documents inside the transaction.
 */
export const createOrder = async (req, res) => {
  const { activeEventID, bookingSeats, userName, userEmail, userPhone } =
    req.body;

  let seatsToBook;
  try {
    seatsToBook = seatCount(bookingSeats);
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }

  for (let attempt = 1; attempt <= MAX_MATERIALIZE_RETRIES; attempt++) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      let activeEvent = null;
      const virtualParts = parseVirtualEventId(activeEventID);

      if (virtualParts) {
        const { scheduleId, dateKey } = virtualParts;

        if (!mongoose.Types.ObjectId.isValid(scheduleId)) {
          throw new Error("Invalid schedule ID");
        }

        activeEvent = await ActiveEvents.findOne({
          scheduleId,
          dateKey,
        }).session(session);

        if (!activeEvent) {
          const schedule = await EventSchedule.findById(scheduleId)
            .session(session)
            .populate({
              path: "eventId",
              select: "_id durationMinutes",
              options: { session },
            })
            .lean();

          if (!schedule || !schedule.isActive || !schedule.eventId?._id) {
            throw new Error("Active event not found");
          }

          if (!isValidOccurrence(schedule, dateKey)) {
            throw new Error("Date outside schedule");
          }
          const durationMinutes = resolveDurationMinutes(
            schedule,
            schedule.eventId,
          );
          const [materialized] = await ActiveEvents.create(
            [
              {
                eventId: schedule.eventId._id,
                scheduleId: schedule._id,
                dateKey,
                date: new Date(`${dateKey}T00:00:00.000Z`),
                time: schedule.time,
                timezone: schedule.timezone || "Europe/Amsterdam",
                durationMinutes,
                price: schedule.price,
                seats: schedule.seats,
                booking: 0,
                vacancies: schedule.seats,
                location: schedule.location,
                status: "active",
                type: schedule.type,
              },
            ],
            { session },
          );

          activeEvent = materialized;
        }
      } else {
        if (!mongoose.Types.ObjectId.isValid(activeEventID)) {
          throw new Error("Invalid active event ID");
        }

        activeEvent =
          await ActiveEvents.findById(activeEventID).session(session);
      }

      if (!activeEvent) {
        throw new Error("Active event not found");
      }

      const now = new Date();

      if (!activeEvent.startsAtUtc || activeEvent.startsAtUtc <= now) {
        await session.abortTransaction();
        session.endSession();
        return res.status(409).json({
          code: "EVENT_ALREADY_STARTED",
          message: "Booking is closed for events that have already started",
        });
      }

      // Atomic seat deduction (protects against concurrent booking of the last seat)
      const updatedEvent = await ActiveEvents.findOneAndUpdate(
        {
          _id: activeEvent._id,
          status: "active",
          vacancies: { $gte: seatsToBook },
          startsAtUtc: { $gt: now },
        },
        {
          $inc: {
            booking: seatsToBook,
            vacancies: -seatsToBook,
          },
        },
        { new: true, session },
      );

      if (!updatedEvent) {
        throw new Error("Not enough available seats");
      }

      const calculatedTotal = seatsToBook * updatedEvent.price;

      const [order] = await Order.create(
        [
          {
            activeEventID: updatedEvent._id,
            eventId: updatedEvent.eventId,
            userName,
            userEmail,
            userPhone: typeof userPhone === "string" ? userPhone.trim() : "",
            bookingSeats: seatsToBook,
            priceTotal: calculatedTotal,
          },
        ],
        { session },
      );

      await session.commitTransaction();
      session.endSession();

      return res.status(201).json(order);
    } catch (error) {
      await session.abortTransaction();
      session.endSession();

      if (
        isScheduleSlotDuplicateError(error) &&
        attempt < MAX_MATERIALIZE_RETRIES
      ) {
        continue;
      }

      return res.status(400).json({
        message: error.message || "Order creation failed",
      });
    }
  }
};

// Retrieving all orders with pagination
export const getAllOrders = async (req, res) => {
  const query = orderQuery({ limit: 10, ...req.query });
  if (!query) return res.sendStatus(400);
  const { page, limit } = query;
  const skip = (page - 1) * limit;

  const data = await Order.find()
    .sort({ createdAt: -1, _id: -1 })
    .skip(parseInt(skip))
    .limit(parseInt(limit))
    .populate("eventId activeEventID"); // Adding data from related collections

  const total = await Order.countDocuments();

  res.json({
    total,
    page: parseInt(page),
    limit: parseInt(limit),
    data,
  });
};

// Retrieval by ID
export const getOrderById = async (req, res) => {
  const { id } = req.params;
  const result = await Order.findById(id).populate("eventId activeEventID");
  if (!result) {
    return res.status(404).json({ message: "Order not found" });
  }
  res.json(result);
};

// Order Update (Adjustment)
export const updateOrder = async (req, res) => {
  const { id } = req.params;
  const { bookingSeats, userName, userEmail, userPhone } = req.body;

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const order = await Order.findById(id).session(session);
    if (!order) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Order not found" });
    }

    // Major #1: rejected order is final - forbid changing seats
    if (order.status === "reject" && bookingSeats !== undefined) {
      await session.abortTransaction();
      session.endSession();
      return res.status(409).json({
        message: "Cannot change seats for a rejected order",
      });
    }

    if (bookingSeats !== undefined) {
      const activeEvent = await ActiveEvents.findById(
        order.activeEventID,
      ).session(session);

      if (!activeEvent) {
        await session.abortTransaction();
        session.endSession();
        return res.status(404).json({ message: "Active event not found" });
      }

      const previousCount = order.bookingSeats;
      const count = seatCount(bookingSeats);

      if (count > previousCount && !canReserve(activeEvent)) {
        await session.abortTransaction();
        session.endSession();
        return res.status(409).json({
          code: "EVENT_ALREADY_STARTED",
          message: "Booking is closed for this slot",
        });
      }

      adjustSeats(activeEvent, count - previousCount);
      await activeEvent.save({ session });
      adjustSeats(activeEvent, count - previousCount);
      await activeEvent.save({ session });

      order.bookingSeats = count;
      if (count !== previousCount) {
        order.priceTotal = count * activeEvent.price;
      }
    }

    if (userName !== undefined) order.userName = userName;
    if (userEmail !== undefined) order.userEmail = userEmail;
    if (userPhone !== undefined) {
      order.userPhone = typeof userPhone === "string" ? userPhone.trim() : "";
    }

    await order.save({ session });

    await session.commitTransaction();
    session.endSession();

    return res.json(order);
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    return res.status(error.status || 400).json({ message: error.message });
  }
};

// Deletion
export const deleteOrder = async (req, res) => {
  const { id } = req.params;

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const order = await Order.findById(id).session(session);
    if (!order) throw new Error("Order not found");

    const activeEvent = await ActiveEvents.findById(
      order.activeEventID,
    ).session(session);

    if (!activeEvent) throw new Error("Active event not found");

    if (order.status !== "reject") {
      adjustSeats(activeEvent, -order.bookingSeats);
      await activeEvent.save({ session });
    }

    await order.deleteOne({ session });

    await session.commitTransaction();
    session.endSession();

    res.json({ message: "Order deleted and seats returned" });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    res.status(400).json({ message: error.message });
  }
};
