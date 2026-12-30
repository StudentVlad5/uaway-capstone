import { Events } from "../models/event.model.js";
import { canManageEvent } from "../helper/orderPolicy.js";
import { EventSchedule } from "../models/eventSchedule.js";
import { normalizeLanguages } from "../helper/normalizeLanguages.js";

/**
 * Get all event schedules (optionally filtered by eventId or isActive).
 */
export const getEventSchedules = async (req, res, next) => {
  try {
    const { eventId, isActive } = req.query;
    const filter = {};

    // Restrict sellers to their own schedules; admins can view all
    if (req.user?.role !== "admin") {
      filter.author = req.user._id;
    }

    if (eventId) filter.eventId = eventId;
    if (isActive !== undefined) filter.isActive = isActive === "true";

    const schedules = await EventSchedule.find(filter)
      .sort({ createdAt: -1 })
      .lean();

    res.json({ data: schedules, total: schedules.length });
  } catch (error) {
    next(error);
  }
};

/**
 * Create a new recurring event schedule rule.
 */
export const createEventSchedule = async (req, res, next) => {
  try {
    const {
      eventId,
      specialist,
      rrule,
      time,
      timezone,
      durationMinutes,
      startDate,
      endDate,
      price,
      seats,
      type,
      languages,
      location,
      excludedDates,
    } = req.body;

    if (
      !eventId ||
      !rrule ||
      !time ||
      !startDate ||
      price === undefined ||
      !seats
    ) {
      return res.status(400).json({
        message:
          "Missing required fields: eventId, rrule, time, startDate, price, seats",
      });
    }

    const parent = await Events.findById(eventId).select(
      "author durationMinutes",
    );
    if (!parent || !canManageEvent(req.user, parent))
      return res.sendStatus(403);
    const authorId = req.user.id;

    if (!authorId) {
      return res
        .status(401)
        .json({ message: "Author ID is missing from token" });
    }

    const schedule = await EventSchedule.create({
      eventId,
      author: authorId,
      specialist: specialist || undefined,
      rrule,
      time,
      timezone: timezone || "Europe/Amsterdam",
      durationMinutes: durationMinutes ?? parent.durationMinutes ?? 120,
      startDate: new Date(startDate),
      endDate: endDate ? new Date(endDate) : null,
      price,
      seats,
      type: type || "online",
      languages: normalizeLanguages(languages),
      location: {
        city: location?.city || "",
        address: location?.address || "",
      },
      excludedDates: Array.isArray(excludedDates) ? excludedDates : [],
      isActive: true,
    });

    res.status(201).json({ data: schedule });
  } catch (error) {
    next(error);
  }
};

/**
 * Update an existing event schedule rule (does not alter already materialized ActiveEvents).
 */
export const updateEventSchedule = async (req, res, next) => {
  try {
    const { id } = req.params;
    const filter = { _id: id };

    if (req.user?.role !== "admin") {
      filter.author = req.user._id || req.user.id || req.user.userId;
    }

    const {
      eventId,
      specialist,
      rrule,
      time,
      timezone,
      durationMinutes,
      startDate,
      endDate,
      price,
      seats,
      type,
      languages,
      location,
      excludedDates,
      isActive,
    } = req.body;

    const updatePayload = {};
    if (eventId !== undefined) {
      const parent = await Events.findById(eventId).select("author");
      if (!parent || !canManageEvent(req.user, parent))
        return res.sendStatus(403);
      updatePayload.eventId = eventId;
    }
    if (specialist !== undefined) updatePayload.specialist = specialist;
    if (rrule !== undefined) updatePayload.rrule = rrule;
    if (time !== undefined) updatePayload.time = time;
    if (timezone !== undefined) updatePayload.timezone = timezone;
    if (durationMinutes !== undefined) {
      updatePayload.durationMinutes = durationMinutes;
    }
    if (startDate !== undefined) updatePayload.startDate = new Date(startDate);
    if (endDate !== undefined) {
      updatePayload.endDate = endDate ? new Date(endDate) : null;
    }
    if (price !== undefined) updatePayload.price = price;
    if (seats !== undefined) updatePayload.seats = seats;
    if (type !== undefined) updatePayload.type = type;
    if (languages !== undefined) {
      updatePayload.languages = normalizeLanguages(languages);
    }
    if (location !== undefined) {
      updatePayload.location = {
        city: location?.city || "",
        address: location?.address || "",
      };
    }
    if (excludedDates !== undefined) {
      updatePayload.excludedDates = Array.isArray(excludedDates)
        ? excludedDates
        : [];
    }
    if (isActive !== undefined) updatePayload.isActive = isActive;

    const updated = await EventSchedule.findOneAndUpdate(
      filter,
      { $set: updatePayload },
      {
        new: true,
        runValidators: true,
      },
    ).lean();

    if (!updated) {
      return res.status(404).json({ message: "Event schedule not found" });
    }

    res.json({ data: updated });
  } catch (error) {
    next(error);
  }
};

/**
 * Soft-deactivate or delete an event schedule rule.
 * Materialized ActiveEvents with bookings remain intact in the database.
 */
export const deleteEventSchedule = async (req, res, next) => {
  try {
    const { id } = req.params;
    const filter = { _id: id };

    if (req.user?.role !== "admin") {
      filter.author = req.user._id;
    }

    const deleted = await EventSchedule.findOneAndDelete(filter).lean();

    if (!deleted) {
      return res.status(404).json({ message: "Event schedule not found" });
    }

    res.json({ message: "Event schedule deleted", data: deleted });
  } catch (error) {
    next(error);
  }
};
