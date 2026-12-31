import rrulePkg from "rrule";
import { resolveDurationMinutes } from "./eventDuration.js";

const { rrulestr } = rrulePkg;

/**
 * Format a Date object as a normalized UTC date key ("YYYY-MM-DD").
 * @param {Date} date
 * @returns {string}
 */
export function toDateKey(date) {
  return new Date(date).toISOString().slice(0, 10);
}

/**
 * Build a deterministic virtual ID for unmaterialized schedule occurrences.
 * Format: "virtual_<scheduleId>_<YYYY-MM-DD>"
 * @param {string} scheduleId
 * @param {string} dateKey
 * @returns {string}
 */
export function buildVirtualEventId(scheduleId, dateKey) {
  return `virtual_${scheduleId}_${dateKey}`;
}

/**
 * Parse a virtual event ID back into { scheduleId, dateKey }.
 * Returns null if the ID is a standard MongoDB ObjectId.
 * @param {string} id
 * @returns {{ scheduleId: string, dateKey: string } | null}
 */
export function parseVirtualEventId(id) {
  if (typeof id !== "string" || !id.startsWith("virtual_")) return null;
  const parts = id.split("_");
  if (parts.length !== 3) return null;
  const [, scheduleId, dateKey] = parts;
  if (!scheduleId || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  return { scheduleId, dateKey };
}

/**
 * Generate virtual ActiveEvent objects from a single EventSchedule rule
 * within [rangeStart, rangeEnd].
 * @param {Object} schedule - Plain JS object (lean) of EventSchedule
 * @param {Date} rangeStart
 * @param {Date} rangeEnd
 * @returns {Array<Object>}
 */
export function expandScheduleInRange(schedule, rangeStart, rangeEnd) {
  if (!schedule?.isActive || !schedule?.rrule) return [];

  const effectiveStart = new Date(
    Math.max(new Date(schedule.startDate).getTime(), rangeStart.getTime()),
  );
  const effectiveEnd = schedule.endDate
    ? new Date(
        Math.min(new Date(schedule.endDate).getTime(), rangeEnd.getTime()),
      )
    : rangeEnd;

  if (effectiveStart > effectiveEnd) return [];

  const rule = rrulestr(schedule.rrule, {
    dtstart: new Date(schedule.startDate),
  });

  const excludedSet = new Set(schedule.excludedDates || []);
  const occurrences = rule.between(effectiveStart, effectiveEnd, true);

  const virtualEvents = [];
  for (const occurrenceDate of occurrences) {
    const dateKey = toDateKey(occurrenceDate);
    if (excludedSet.has(dateKey)) continue;

    const scheduleIdStr = String(schedule._id);

    virtualEvents.push({
      _id: buildVirtualEventId(scheduleIdStr, dateKey),
      isVirtual: true,
      scheduleId: schedule._id,
      dateKey,
      date: occurrenceDate,
      time: schedule.time,
      timezone: schedule.timezone ?? "Europe/Amsterdam",
      durationMinutes: resolveDurationMinutes(schedule, schedule.parentEvent),
      price: schedule.price,
      seats: schedule.seats,
      booking: 0,
      vacancies: schedule.seats,
      location: schedule.location,
      status: "active",
      type: schedule.type,
    });
  }

  return virtualEvents;
}

/**
 * Merge real ActiveEvent documents from MongoDB with virtual schedule occurrences.
 * Real documents always override virtual ones for the same (scheduleId, dateKey).
 * @param {Array<Object>} realEvents - Lean ActiveEvent documents
 * @param {Array<Object>} schedules - Lean EventSchedule documents
 * @param {Date} rangeStart
 * @param {Date} rangeEnd
 * @returns {Array<Object>} Sorted chronologically by date + time
 */
export function mergeRealAndVirtualEvents(
  realEvents,
  schedules,
  rangeStart,
  rangeEnd,
) {
  // Track materialized occurrences so virtual copies are skipped
  const materializedKeys = new Set();
  for (const ev of realEvents) {
    if (ev.scheduleId && ev.dateKey) {
      materializedKeys.add(`${String(ev.scheduleId)}_${ev.dateKey}`);
    }
  }

  const merged = [...realEvents];

  for (const schedule of schedules) {
    const virtualList = expandScheduleInRange(schedule, rangeStart, rangeEnd);
    for (const virtualEv of virtualList) {
      const key = `${String(virtualEv.scheduleId)}_${virtualEv.dateKey}`;
      if (!materializedKeys.has(key)) {
        merged.push(virtualEv);
      }
    }
  }

  // Sort chronologically by dateKey and start time
  merged.sort((a, b) => {
    const dateCompare = toDateKey(a.date).localeCompare(toDateKey(b.date));
    if (dateCompare !== 0) return dateCompare;
    return String(a.time || "").localeCompare(String(b.time || ""));
  });

  return merged;
}

export function isValidOccurrence(schedule, dateKey) {
  if (!schedule || typeof dateKey !== "string") return false;

  const start = new Date(`${dateKey}T00:00:00.000Z`);
  if (
    !Number.isFinite(start.getTime()) ||
    start.toISOString().slice(0, 10) !== dateKey
  ) {
    return false;
  }

  const end = new Date(start.getTime() + 86399999);
  return expandScheduleInRange(schedule, start, end).length > 0;
}
