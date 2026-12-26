import Order from "../models/orders.model.js";
import { Events } from "../models/event.model.js";

/**
 * GET /api/orders/organizer
 * For seller: all his tikets
 */
export const getOrganizerTicketOrders = async (req, res, next) => {
  try {
    const { status, eventId, search, page = 1, limit = 20 } = req.query;

    // author / owner / userId / specialist
    const myEvents = await Events.find({ author: req.user._id })
      .select("_id")
      .lean();
    const myEventIds = myEvents.map((e) => e._id);

    const filter = { eventId: { $in: myEventIds } };
    if (eventId && myEventIds.map(String).includes(String(eventId))) {
      filter.eventId = eventId;
    }
    if (status && status !== "all") filter.status = status;
    if (search) {
      const rx = new RegExp(search.trim(), "i");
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
    const { status, eventId, search, page = 1, limit = 20 } = req.query;

    const filter = {};
    if (eventId) filter.eventId = eventId;
    if (status && status !== "all") filter.status = status;
    if (search) {
      const rx = new RegExp(search.trim(), "i");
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

    const isAdmin = req.user.role === "admin";
    if (!isAdmin && String(order.eventId?.author) !== String(req.user._id)) {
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
  try {
    const { id } = req.params;
    const { bookingSeats, priceTotal, activeEventID, userName, userEmail } =
      req.body;

    const order = await Order.findById(id).populate("eventId", "author title");
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    const isAdmin = req.user.role === "admin";
    if (!isAdmin && String(order.eventId?.author) !== String(req.user._id)) {
      return res.status(403).json({ message: "Forbidden" });
    }

    if (activeEventID) {
      const targetSlot = await ActiveEvents.findById(activeEventID).lean();
      if (!targetSlot) {
        return res.status(404).json({ message: "Event date slot not found" });
      }
      order.activeEventID = activeEventID;
    }

    if (bookingSeats !== undefined && Number(bookingSeats) >= 1) {
      order.bookingSeats = Number(bookingSeats);
    }

    if (priceTotal !== undefined && Number(priceTotal) >= 0) {
      order.priceTotal = Number(priceTotal);
    }

    if (typeof userName === "string" && userName.trim().length >= 2) {
      order.userName = userName.trim();
    }

    if (typeof userEmail === "string" && userEmail.trim()) {
      order.userEmail = userEmail.trim();
    }

    await order.save();
    res.json({ order });
  } catch (err) {
    next(err);
  }
};
