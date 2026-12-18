import mongoose from "mongoose";
import Order from "../models/orders.model.js";
import { ActiveEvents } from "../models/activeEvents.model.js";
import { EventSchedule } from "../models/eventSchedule.js";
import { parseVirtualEventId } from "../helper/scheduleHelpers.js";

/**
 * POST /orders
 * Create a booking order. Lazily materializes virtual schedule occurrences
 * into real ActiveEvent documents inside the transaction.
 */
export const createOrder = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { activeEventID, bookingSeats, userName, userEmail } = req.body;
    const seatsToBook = Number(bookingSeats);

    if (!Number.isFinite(seatsToBook) || seatsToBook < 1) {
      throw new Error("Invalid bookingSeats value");
    }

    let activeEvent = null;

    // 1. Check if the booking targets a virtual schedule occurrence
    const virtualParts = parseVirtualEventId(activeEventID);

    if (virtualParts) {
      const { scheduleId, dateKey } = virtualParts;

      if (!mongoose.Types.ObjectId.isValid(scheduleId)) {
        throw new Error("Invalid schedule ID");
      }

      // Check if another request has already materialized this occurrence
      activeEvent = await ActiveEvents.findOne({ scheduleId, dateKey }).session(
        session,
      );

      if (!activeEvent) {
        const schedule =
          await EventSchedule.findById(scheduleId).session(session);

        if (!schedule || !schedule.isActive) {
          throw new Error("Active event not found");
        }

        if ((schedule.excludedDates || []).includes(dateKey)) {
          throw new Error("Selected event date is cancelled");
        }

        const [materialized] = await ActiveEvents.create(
          [
            {
              eventId: schedule.eventId,
              scheduleId: schedule._id,
              dateKey,
              date: new Date(`${dateKey}T00:00:00.000Z`),
              time: schedule.time,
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
      // Standard booking flow for standalone or already materialized events
      if (!mongoose.Types.ObjectId.isValid(activeEventID)) {
        throw new Error("Invalid active event ID");
      }

      activeEvent = await ActiveEvents.findById(activeEventID).session(session);
    }

    if (!activeEvent) {
      throw new Error("Active event not found");
    }

    // 2. Check available seats
    if (activeEvent.vacancies < seatsToBook) {
      throw new Error("Not enough available seats");
    }

    // 3. Update booking counters
    activeEvent.booking += seatsToBook;
    activeEvent.vacancies = activeEvent.seats - activeEvent.booking;
    await activeEvent.save({ session });

    // 4. Create the order referencing the real materialized ObjectId
    const calculatedTotal = seatsToBook * activeEvent.price;

    const [order] = await Order.create(
      [
        {
          activeEventID: activeEvent._id,
          eventId: activeEvent.eventId,
          userName,
          userEmail,
          bookingSeats: seatsToBook,
          priceTotal: calculatedTotal,
        },
      ],
      { session },
    );

    await session.commitTransaction();
    session.endSession();

    res.status(201).json(order);
  } catch (error) {
    await session.abortTransaction();
    session.endSession();

    res.status(400).json({
      message: error.message || "Order creation failed",
    });
  }
};

// Retrieving all orders with pagination
export const getAllOrders = async (req, res) => {
  const { page = 1, limit = 10 } = req.query;
  const skip = (page - 1) * limit;

  const data = await Order.find()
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
  const { bookingSeats } = req.body;

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const order = await Order.findById(id).session(session);
    if (!order) throw new Error("Order not found");

    const activeEvent = await ActiveEvents.findById(
      order.activeEventID,
    ).session(session);

    if (!activeEvent) throw new Error("Active event not found");

    const diff = bookingSeats - order.bookingSeats;

    // If we increase the number of tickets
    if (diff > 0 && activeEvent.vacancies < diff) {
      throw new Error("Not enough available seats");
    }

    // We are correcting the event
    activeEvent.booking += diff;
    activeEvent.vacancies = activeEvent.seats - activeEvent.booking;
    await activeEvent.save({ session });

    // Updating order

    order.bookingSeats = bookingSeats;
    order.priceTotal = bookingSeats * (order.pricePerSeat || 0);

    if (req.body.userName) order.userName = req.body.userName;
    if (req.body.userEmail) order.userEmail = req.body.userEmail;

    await order.save({ session });

    await session.commitTransaction();
    session.endSession();

    res.json(order);
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    res.status(400).json({ message: error.message });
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

    activeEvent.booking -= order.bookingSeats;
    if (activeEvent.booking < 0) activeEvent.booking = 0;

    activeEvent.vacancies = activeEvent.seats - activeEvent.booking;
    await activeEvent.save({ session });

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
