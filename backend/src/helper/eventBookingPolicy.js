import { computeEventUtcBounds } from "./eventDateTime.js";

/**
 * Pure booking availability & UTC timing calculator.
 * Shared between public event DTOs and booking validation.
 */
export function getBookingAvailability(item, nowMs = Date.now()) {
  const timezone = item.timezone || "Europe/Amsterdam";
  const durationMinutes =
    item.durationMinutes ?? item.parentEvent?.durationMinutes ?? 120;

  let startsAtUtc = item.startsAtUtc ? new Date(item.startsAtUtc) : null;
  let endsAtUtc = item.endsAtUtc ? new Date(item.endsAtUtc) : null;

  if ((!startsAtUtc || !endsAtUtc) && item.date && item.time) {
    const bounds = computeEventUtcBounds({
      date: item.date,
      time: item.time,
      timezone,
      durationMinutes,
    });
    startsAtUtc = bounds.startsAtUtc;
    endsAtUtc = bounds.endsAtUtc;
  }

  const startMs = startsAtUtc instanceof Date ? startsAtUtc.getTime() : NaN;
  const endMs = endsAtUtc instanceof Date ? endsAtUtc.getTime() : NaN;
  const hasValidStart = Number.isFinite(startMs);
  const hasValidEnd = Number.isFinite(endMs);
  const isActive = item.status === "active";
  const hasSeats =
    (item.vacancies ?? (item.seats || 0) - (item.booking || 0)) > 0;

  let bookingClosedReason = null;
  if (!isActive) bookingClosedReason = "EVENT_INACTIVE";
  else if (!hasValidStart) bookingClosedReason = "INVALID_EVENT_TIME";
  else if (startMs <= nowMs) bookingClosedReason = "EVENT_STARTED";
  else if (!hasSeats) bookingClosedReason = "SOLD_OUT";

  return {
    timezone,
    durationMinutes,
    startsAtUtc: hasValidStart ? startsAtUtc.toISOString() : null,
    endsAtUtc: hasValidEnd ? endsAtUtc.toISOString() : null,
    canBook: bookingClosedReason === null,
    bookingClosedReason,
  };
}
