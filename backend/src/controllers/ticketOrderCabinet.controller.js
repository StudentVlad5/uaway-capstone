import {
  canManageEvent,
  canReserve,
  orderQuery,
  seatCount,
  adjustSeats,
} from "../helper/orderPolicy.js";
import Order from "../models/orders.model.js";
import { Events } from "../models/event.model.js";
import { ActiveEvents } from "../models/activeEvents.model.js";
import { sendTicketOrderStatusEmail } from "../helper/email_notifications.js";

const TICKET_ORDER_TRANSITIONS = {
  new: ["accept", "reject"],
  accept: ["reject"],
  reject: [], // фінальний стан: місця вже повернуто
};

function canTransitionTicketOrder(from, to) {
  return TICKET_ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * GET /api/orders/organizer
 * For seller: all his tickets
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
      filter.$or = [{ userName: rx }, { userEmail: rx }, { userPhone: rx }];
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
 * For admin: tickets from all sellers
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
 * Атомарна зміна статусу + повернення місць при переході в "reject"
 */
export const updateTicketOrderStatus = async (req, res, next) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!["new", "accept", "reject"].includes(status)) {
    return res.status(400).json({ message: "Invalid status" });
  }

  const fail = (httpStatus, code, message) => {
    throw Object.assign(new Error(message), { status: httpStatus, code });
  };

  try {
    let changed = false;

    const order = await Order.db.transaction(async (session) => {
      const current = await Order.findById(id)
        .session(session)
        .populate("eventId", "author");

      if (!current) fail(404, "ORDER_NOT_FOUND", "Order not found");
      if (!canManageEvent(req.user, current.eventId)) {
        fail(403, "FORBIDDEN", "Forbidden");
      }

      // Ідемпотентний повтор із тим самим статусом - не чіпаємо місця й не шлемо лист вдруге
      if (current.status === status) {
        return current;
      }

      if (!canTransitionTicketOrder(current.status, status)) {
        fail(
          409,
          "INVALID_STATUS_TRANSITION",
          `Cannot change order status from ${current.status} to ${status}`,
        );
      }

      // Атомарне умовне оновлення статусу: гарантує, що два паралельні запити не пройдуть обидва
      const updated = await Order.findOneAndUpdate(
        { _id: id, status: current.status },
        { $set: { status } },
        { new: true, session },
      );

      if (!updated) {
        fail(
          409,
          "CONCURRENT_MODIFICATION",
          "Order status was already changed",
        );
      }

      // Якщо переводимо в "reject" - атомарно повертаємо місця рівно один раз
      if (status === "reject") {
        const released = await ActiveEvents.findOneAndUpdate(
          {
            _id: updated.activeEventID,
            booking: { $gte: updated.bookingSeats },
          },
          {
            $inc: {
              booking: -updated.bookingSeats,
              vacancies: updated.bookingSeats,
            },
          },
          { new: true, session },
        );

        if (!released) {
          fail(409, "SEAT_RELEASE_CONFLICT", "Cannot release booked seats");
        }
      }

      changed = true;
      return updated;
    });

    if (changed && order.userEmail) {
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
    if (err.name === "CastError") return res.sendStatus(400);
    if (err.status) {
      return res
        .status(err.status)
        .json({ code: err.code, message: err.message });
    }
    next(err);
  }
};

/**
 * PATCH /api/orders/:id/details
 * Заборонено змінювати місця/слот для вже відхиленого ("reject") замовлення
 */
export const updateTicketOrderDetails = async (req, res, next) => {
  const { bookingSeats, activeEventID, userName, userEmail, userPhone } =
    req.body;
  const fail = (status, message) => {
    throw Object.assign(new Error(message), { status });
  };

  try {
    const order = await Order.db.transaction(async (session) => {
      const current = await Order.findById(req.params.id)
        .session(session)
        .populate("eventId", "author title");
      if (!current) fail(404, "Order not found");
      if (!canManageEvent(req.user, current.eventId)) fail(403, "Forbidden");
      if (!current.eventId) fail(409, "Missing event");

      const moving =
        activeEventID &&
        String(activeEventID) !== String(current.activeEventID);

      if (
        current.status === "reject" &&
        (moving || bookingSeats !== undefined)
      ) {
        fail(409, "Cannot change seats or event slot of a rejected order");
      }

      if (current.status !== "reject") {
        const old = await ActiveEvents.findById(current.activeEventID).session(
          session,
        );
        const target = moving
          ? await ActiveEvents.findById(activeEventID).session(session)
          : old;

        if (
          !old ||
          !target ||
          !old.eventId.equals(current.eventId._id) ||
          !target.eventId.equals(current.eventId._id)
        ) {
          fail(409, "Invalid event slot");
        }
        let count;
        try {
          count = seatCount(bookingSeats ?? current.bookingSeats);
        } catch (error) {
          fail(400, error.message);
        }

        const increasing = count > current.bookingSeats;
        if ((moving || increasing) && !canReserve(target)) {
          fail(409, "Booking is closed for this slot");
        }

        try {
          if (moving) adjustSeats(old, -current.bookingSeats);
          adjustSeats(target, moving ? count : count - current.bookingSeats);
        } catch (error) {
          fail(400, error.message);
        }

        if (moving) await old.save({ session });
        await target.save({ session });
        current.activeEventID = target._id;
        if (moving || count !== current.bookingSeats) {
          current.priceTotal = count * target.price;
        }
        current.bookingSeats = count;
      }

      if (typeof userName === "string") current.userName = userName.trim();
      if (typeof userEmail === "string") current.userEmail = userEmail.trim();
      if (userPhone !== undefined) {
        current.userPhone =
          typeof userPhone === "string" ? userPhone.trim() : "";
      }
      return current.save({ session });
    });

    res.json({ order });
  } catch (err) {
    if (err.name === "CastError" || err.name === "ValidationError") {
      return res.sendStatus(400);
    }
    if (err.status) {
      return res.status(err.status).json({ message: err.message });
    }
    next(err);
  }
};
