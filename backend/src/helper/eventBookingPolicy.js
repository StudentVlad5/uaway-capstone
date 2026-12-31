import { computeEventUtcBounds } from "./eventDateTime.js";
import { resolveDurationMinutes } from "./eventDuration.js";

/**
 * Pure booking availability & UTC timing calculator.
 * Shared between public event DTOs and booking validation.
 */
export function getBookingAvailability(item, nowMs = Date.now()) {
  const timezone = item.timezone || "Europe/Amsterdam";
  const durationMinutes = resolveDurationMinutes(item, item.parentEvent);

  let startsAtUtc = item.startsAtUtc ? new Date(item.startsAtUtc) : null;
  let endsAtUtc = item.endsAtUtc ? new Date(item.endsAtUtc) : null;

  // #1002 & #1003: compute startsAtUtc only for virtual occurrences that have no saved UTC.
  // Never overwrite an existing startsAtUtc when only endsAtUtc is missing.
  if (!startsAtUtc && item.isVirtual && item.date && item.time) {
    try {
      const bounds = computeEventUtcBounds({
        date: item.date,
        time: item.time,
        timezone,
        durationMinutes,
      });
      startsAtUtc = bounds.startsAtUtc;
      endsAtUtc = bounds.endsAtUtc;
    } catch (error) {
      if (!(error instanceof RangeError)) {
        throw error;
      }

      console.warn(
        `[eventBookingPolicy] Invalid local time for event ${item._id || "unknown"}:`,
        error.message,
      );

      return {
        timezone,
        durationMinutes,
        startsAtUtc: null,
        endsAtUtc: null,
        canBook: false,
        bookingClosedReason: "INVALID_EVENT_TIME",
      };
    }
  }

  const startMs = startsAtUtc instanceof Date ? startsAtUtc.getTime() : NaN;
  const hasValidStart = Number.isFinite(startMs);

  // Fill missing endsAtUtc from valid startsAtUtc without touching startsAtUtc
  if (hasValidStart && !endsAtUtc) {
    endsAtUtc = new Date(startMs + durationMinutes * 60_000);
  }

  const endMs = endsAtUtc instanceof Date ? endsAtUtc.getTime() : NaN;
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
