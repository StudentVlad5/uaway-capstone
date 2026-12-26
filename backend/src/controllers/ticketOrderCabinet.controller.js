import { canManageEvent, orderQuery, seatCount, adjustSeats } from "../helper/orderPolicy.js";
import Order from "../models/orders.model.js";
import { Events } from "../models/event.model.js";

/**
 * GET /api/orders/organizer
 * For seller: all his tikets
 */
export const getOrganizerTicketOrders = async (req, res, next) => {
  try {
    const query = orderQuery(req.query);
    if (!query) return res.sendStatus(400);
    const { page, limit, rx } = query;
    const { status, eventId } = req.query;

    const myEvents = await Events.find({ author: req.user._id })
      .select("_id")
      .lean();
    const myEventIds = myEvents.map((e) => e._id);

    const filter = { eventId: { $in: myEventIds } };
    if (eventId && myEventIds.map(String).includes(String(eventId))) {
      filter.eventId = eventId;
    }
    if (status && status !== "all") filter.status = status;
    if (rx) {
      filter.$or = [{ userName: rx }, { userEmail: rx }];
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [items, total, newCount] = await Promise.all([
      Order.find(filter)
        .populate("eventId", "title category")
        .populate("activeEventID", "date price")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Order.countDocuments(filter),
      Order.countDocuments({ eventId: { $in: myEventIds }, status: "new" }),
    ]);

    res.json({
      items,
      total,
      newCount,
      page: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/orders/admin/all
 * For admin: tikets from all sellers
 */
export const getAllTicketOrdersAdmin = async (req, res, next) => {
  try {
    const query = orderQuery(req.query);
    if (!query) return res.sendStatus(400);
    const { page, limit, rx } = query;
    const { status, eventId } = req.query;

    const filter = {};
    if (eventId) filter.eventId = eventId;
    if (status && status !== "all") filter.status = status;
    if (rx) {
      filter.$or = [{ userName: rx }, { userEmail: rx }];
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [items, total] = await Promise.all([
      Order.find(filter)
        .populate("eventId", "title category author")
        .populate("activeEventID", "date price")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Order.countDocuments(filter),
    ]);

    res.json({
      items,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/orders/:id/status
 * For seller and for admin
 */
export const updateTicketOrderStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["new", "accept", "reject"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const order = await Order.findById(id).populate("eventId", "author");
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (!canManageEvent(req.user, order.eventId)) {
      return res.status(403).json({ message: "Forbidden" });
    }

    order.status = status;
    await order.save();
    if (order.userEmail) {
      try {
        await sendTicketOrderStatusEmail(order.userEmail, {
          orderId: order._id,
          userName: order.userName,
          status,
          bookingSeats: order.bookingSeats,
          priceTotal: order.priceTotal,
        });
      } catch (mailErr) {
        console.error("Ticket status email failed:", mailErr?.message);
      }
    }

    res.json({ order });
  } catch (err) {
    next(err);
  }
};

import { ActiveEvents } from "../models/activeEvents.model.js";
import { sendTicketOrderStatusEmail } from "../helper/email_notifications.js";

export const updateTicketOrderDetails = async (req, res, next) => {
  const { bookingSeats, activeEventID, userName, userEmail } = req.body;
  const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
  try {
    const order = await Order.db.transaction(async session => {
      const current = await Order.findById(req.params.id).session(session).populate("eventId", "author title");
      if (!current) fail(404, "Order not found");
      if (!canManageEvent(req.user, current.eventId)) fail(403, "Forbidden");
      if (!current.eventId) fail(409, "Missing event");

      const old = await ActiveEvents.findById(current.activeEventID).session(session);
      const moving = activeEventID && String(activeEventID) !== String(current.activeEventID);
      const target = moving ? await ActiveEvents.findById(activeEventID).session(session) : old;
      if (!old || !target || !old.eventId.equals(current.eventId._id) ||
          !target.eventId.equals(current.eventId._id)) fail(409, "Invalid event slot");

      let count;
      try {
        count = seatCount(bookingSeats ?? current.bookingSeats);
        if (moving) adjustSeats(old, -current.bookingSeats);
        adjustSeats(target, moving ? count : count - current.bookingSeats);
      } catch (error) {
        fail(400, error.message);
      }
      if (moving) await old.save({ session });
      await target.save({ session });
      current.activeEventID = target._id;
      if (moving || count !== current.bookingSeats) current.priceTotal = count * target.price;
      current.bookingSeats = count;
      if (typeof userName === "string") current.userName = userName.trim();
      if (typeof userEmail === "string") current.userEmail = userEmail.trim();
      return current.save({ session });
    });
    res.json({ order });
  } catch (err) {
    if (err.name === "CastError" || err.name === "ValidationError") return res.sendStatus(400);
    next(err);
  }
};
