const DEFAULT_TIMEZONE = "Europe/Amsterdam";
const DEFAULT_DURATION_MINUTES = 120;

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Strictly validates an HH:mm event time string and returns numeric hours and minutes.
 */
export function parseEventTime(time) {
  if (typeof time !== "string" || !TIME_PATTERN.test(time)) {
    throw new RangeError(`Invalid event time: "${time}" (expected HH:mm)`);
  }

  const [hours, minutes] = time.split(":").map(Number);
  return { hours, minutes };
}

/**
 * Returns local calendar/time parts for a given UTC instant in the target timezone.
 */
function getLocalParts(utcDate, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(utcDate);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;

  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(hour),
    minute: Number(map.minute),
    second: Number(map.second),
  };
}

/**
 * Returns the timezone offset in milliseconds for a specific UTC instant.
 */
function getTimezoneOffsetMs(utcDate, timeZone) {
  const p = getLocalParts(utcDate, timeZone);
  const asUtc = Date.UTC(
    p.year,
    p.month - 1,
    p.day,
    p.hour,
    p.minute,
    p.second,
  );
  return asUtc - utcDate.getTime();
}

/**
 * Computes startsAtUtc and endsAtUtc from a local date, time ("18:30"), timezone, and duration.
 * Throws RangeError for invalid time formats or nonexistent local DST times (spring-forward gap).
 */
export function computeEventUtcBounds({
  date,
  time = "00:00",
  timezone = DEFAULT_TIMEZONE,
  durationMinutes = DEFAULT_DURATION_MINUTES,
}) {
  if (!date) return { startsAtUtc: null, endsAtUtc: null };

  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return { startsAtUtc: null, endsAtUtc: null };

  const { hours: hh, minutes: mm } = parseEventTime(time);

  if (!Number.isInteger(durationMinutes) || durationMinutes < 1) {
    throw new RangeError(
      `Invalid durationMinutes: "${durationMinutes}" (expected positive integer)`,
    );
  }

  const year = d.getUTCFullYear();
  const month = d.getUTCMonth();
  const day = d.getUTCDate();

  // Initial UTC estimate, then adjust by the actual offset in the target timezone
  const guessUtc = new Date(Date.UTC(year, month, day, hh, mm, 0));
  const offset1 = getTimezoneOffsetMs(guessUtc, timezone);
  let startsAtUtc = new Date(guessUtc.getTime() - offset1);

  // Re-check offset in case DST transitions during this hour
  const offset2 = getTimezoneOffsetMs(startsAtUtc, timezone);
  if (offset2 !== offset1) {
    startsAtUtc = new Date(guessUtc.getTime() - offset2);
  }

  // Verify the resolved local wall-clock time matches the requested input.
  // A mismatch indicates a nonexistent local time inside a DST spring-forward gap.
  const resolved = getLocalParts(startsAtUtc, timezone);
  if (
    resolved.year !== year ||
    resolved.month !== month + 1 ||
    resolved.day !== day ||
    resolved.hour !== hh ||
    resolved.minute !== mm
  ) {
    throw new RangeError(
      `Nonexistent local time "${time}" on ${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")} in timezone "${timezone}" (DST transition)`,
    );
  }

  const endsAtUtc = new Date(
    startsAtUtc.getTime() + durationMinutes * 60 * 1000,
  );

  return { startsAtUtc, endsAtUtc };
}
