import { Events } from "../models/event.model.js";
import { canManageEvent } from "../helper/orderPolicy.js";
import mongoose from "mongoose";
import { ActiveEvents } from "../models/activeEvents.model.js";
import { EventSchedule } from "../models/eventSchedule.js";
import {
  mergeRealAndVirtualEvents,
  parseVirtualEventId,
} from "../helper/scheduleHelpers.js";
import { normalizeLanguages } from "../helper/normalizeLanguages.js";

/**
 * GET /active-events
 * List active events (real materialized instances + virtual schedule occurrences)
 * with pagination, search by title, and status filtering.
 */
export const getActiveEvents = async (req, res) => {
  const {
    page = 1,
    limit = 10,
    search = "",
    filter = "all",
    from,
    to,
  } = req.query;
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Number(limit) || 10);
  const skip = (pageNum - 1) * limitNum;
  const now = new Date();

  try {
    // Default expansion window for virtual schedule occurrences: today -> +6 months
    const defaultStart = new Date(now);
    defaultStart.setUTCHours(0, 0, 0, 0);
    const defaultEnd = new Date(defaultStart);
    defaultEnd.setUTCFullYear(defaultEnd.getUTCFullYear() + 2); // +1 year (or +2 for 2 years)

    const rangeStart = from ? new Date(from) : defaultStart;
    const rangeEnd = to ? new Date(to) : defaultEnd;

    let matchQuery = {};

    if (filter === "active") {
      matchQuery.status = "active";
      matchQuery.date = { $gte: rangeStart, $lte: rangeEnd };
    } else if (filter === "archived") {
      matchQuery.$or = [{ status: "archived" }, { date: { $lt: now } }];
    } else {
      matchQuery = {};
    }

    // 1. Fetch real materialized ActiveEvents with parentEvent lookup
    const realEvents = await ActiveEvents.aggregate([
      {
        $lookup: {
          from: "events",
          localField: "eventId",
          foreignField: "_id",
          as: "parentEvent",
        },
      },
      { $unwind: "$parentEvent" },
      {
        $match: {
          ...matchQuery,
          "parentEvent.title.uk": { $regex: search, $options: "i" },
        },
      },
    ]);

    let merged = realEvents;

    // 2. Merge virtual occurrences from EventSchedule for "active" and "all" filters
    if (filter !== "archived") {
      const schedules = await EventSchedule.find({
        isActive: true,
        startDate: { $lte: rangeEnd },
        $or: [{ endDate: null }, { endDate: { $gte: rangeStart } }],
      })
        .populate("eventId")
        .lean();

      const searchRegex = search ? new RegExp(search, "i") : null;

      // Keep schedules whose populated parent event matches the search query
      const matchingSchedules = schedules
        .filter((s) => {
          if (!s.eventId) return false;
          if (!searchRegex) return true;
          return searchRegex.test(s.eventId?.title?.uk || "");
        })
        .map((s) => ({
          ...s,
          parentEvent: s.eventId,
          eventId: s.eventId._id,
        }));

      merged = mergeRealAndVirtualEvents(
        realEvents,
        matchingSchedules,
        rangeStart,
        rangeEnd,
      );

      // Preserve parentEvent field on virtual occurrences generated from schedules
      const scheduleMap = new Map(
        matchingSchedules.map((s) => [String(s._id), s.parentEvent]),
      );
      merged = merged.map((item) =>
        item.isVirtual
          ? {
              ...item,
              parentEvent: scheduleMap.get(String(item.scheduleId)) || null,
            }
          : item,
      );
    }

    // 3. Sort: active ascending (nearest first), archived/all descending
    merged.sort((a, b) => {
      const diff = new Date(a.date).getTime() - new Date(b.date).getTime();
      if (diff !== 0) return filter === "active" ? diff : -diff;
      return String(a.time || "").localeCompare(String(b.time || ""));
    });

    // 4. Paginate in memory over the merged list
    const total = merged.length;
    const data = merged.slice(skip, skip + limitNum);

    res.json({
      data,
      total,
      totalPages: Math.ceil(total / limitNum),
      currentPage: pageNum,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * GET /active-events/:id
 * Fetch a single session (supports both MongoDB ObjectId and virtual_<scheduleId>_<YYYY-MM-DD>).
 */
export const getActiveEventById = async (req, res) => {
  try {
    const { id } = req.params;

    // Handle virtual schedule occurrence IDs
    const virtualParts = parseVirtualEventId(id);
    if (virtualParts) {
      const { scheduleId, dateKey } = virtualParts;

      if (!mongoose.Types.ObjectId.isValid(scheduleId)) {
        return res.status(400).json({ message: "Invalid schedule ID" });
      }

      // If this occurrence was already materialized in DB, return the real document
      const existing = await ActiveEvents.findOne({ scheduleId, dateKey })
        .populate("eventId")
        .lean();

      if (existing) {
        return res.json({
          ...existing,
          parentEvent: existing.eventId,
        });
      }

      const schedule = await EventSchedule.findById(scheduleId)
        .populate("eventId")
        .populate("specialist")
        .lean();

      if (!schedule || !schedule.isActive) {
        return res.status(404).json({ message: "Active event not found" });
      }

      if ((schedule.excludedDates || []).includes(dateKey)) {
        return res.status(404).json({ message: "Event date is cancelled" });
      }

      return res.json({
        _id: id,
        isVirtual: true,
        scheduleId: schedule._id,
        dateKey,
        eventId: schedule.eventId?._id,
        parentEvent: schedule.eventId || null,
        specialist: schedule.specialist || null,
        date: new Date(`${dateKey}T00:00:00.000Z`),
        time: schedule.time,
        price: schedule.price,
        seats: schedule.seats,
        booking: 0,
        vacancies: schedule.seats,
        location: schedule.location,
        status: "active",
        type: schedule.type,
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid ID" });
    }

    const event = await ActiveEvents.findById(id).populate("eventId");

    if (!event) {
      return res.status(404).json({ message: "Active event not found" });
    }

    res.json(event);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * POST /active-events
 * Create a new standalone session.
 */
export const addActiveEvent = async (req, res) => {
  try {
    const {
      eventId,
      date,
      time,
      price,
      seats,
      location,
      status,
      type,
      languages,
      timezone,
      durationMinutes,
    } = req.body;
    const parent = await Events.findById(eventId).select(
      "author durationMinutes",
    );
    if (!parent || !canManageEvent(req.user, parent))
      return res.sendStatus(403);
    if (!Number.isSafeInteger(Number(seats))) return res.sendStatus(400);
    const payload = {
      eventId,
      date,
      time,
      price,
      seats,
      location,
      status,
      type,
      languages: normalizeLanguages(languages),
      ...(timezone ? { timezone } : {}),
      durationMinutes: durationMinutes ?? parent.durationMinutes ?? 120,
    };
    const newEvent = await ActiveEvents.create(payload);
    res.status(201).json(newEvent);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

/**
 * PUT /active-events/:id
 * Update an existing session.
 */
export const updateActiveEventById = async (req, res) => {
  try {
    const { id } = req.params;
    const slot = await ActiveEvents.findById(id);
    if (!slot) return res.sendStatus(404);
    const parent = await Events.findById(slot.eventId).select("author");
    if (!canManageEvent(req.user, parent)) return res.sendStatus(403);
    for (const key of [
      "date",
      "time",
      "price",
      "seats",
      "location",
      "status",
      "type",
      "languages",
      "timezone",
      "durationMinutes",
    ]) {
      if (req.body[key] !== undefined) slot.set(key, req.body[key]);
    }
    if (!Number.isSafeInteger(slot.seats) || slot.seats < slot.booking)
      return res.sendStatus(400);
    slot.vacancies = slot.seats - slot.booking;
    slot.$where = { booking: slot.booking };
    res.json(await slot.save());
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

/**
 * DELETE /active-events/:id
 * Soft-archive a real session or exclude a single date from an EventSchedule if virtual.
 */
export const deleteActiveEventById = async (req, res) => {
  try {
    const { id } = req.params;

    // If deleting a virtual occurrence, add its dateKey to schedule.excludedDates
    const virtualParts = parseVirtualEventId(id);
    if (virtualParts) {
      const { scheduleId, dateKey } = virtualParts;
      const updatedSchedule = await EventSchedule.findOneAndUpdate(
        {
          _id: scheduleId,
          ...(req.user.role === "admin" ? {} : { author: req.user.id }),
        },
        { $addToSet: { excludedDates: dateKey } },
        { new: true },
      );

      if (!updatedSchedule) {
        return res.status(404).json({ message: "Event schedule not found" });
      }

      return res.json({
        message: "Virtual occurrence excluded from schedule",
        excludedDate: dateKey,
      });
    }

    const slot = await ActiveEvents.findById(id).select("eventId");
    if (!slot) return res.sendStatus(404);
    const parent = await Events.findById(slot.eventId).select("author");
    if (!canManageEvent(req.user, parent)) return res.sendStatus(403);
    const deleted = await ActiveEvents.findByIdAndUpdate(
      id,
      { status: "archived" },
      { new: true },
    );

    if (!deleted) {
      return res.status(404).json({ message: "Active event not found" });
    }

    res.json({ message: "Active event archived", deleted });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
