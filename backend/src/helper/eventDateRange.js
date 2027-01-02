const MAX_RANGE_MS = 366 * 24 * 60 * 60 * 1000;

export function parseCalendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime())) {
    return null;
  }

  // Rejects overflow dates like 2030-02-30 -> 2030-03-02
  return date.toISOString().slice(0, 10) === value ? date : null;
}

export function resolveEventDateRange({ from, to, now = new Date() }) {
  const defaultStart = new Date(now);
  defaultStart.setUTCHours(0, 0, 0, 0);

  let rangeStart = null;
  let rangeEnd = null;

  if (from !== undefined && from !== "") {
    rangeStart = parseCalendarDate(from);
    if (!rangeStart) {
      return { error: "Invalid 'from' date parameter" };
    }
  }

  if (to !== undefined && to !== "") {
    rangeEnd = parseCalendarDate(to);
    if (!rangeEnd) {
      return { error: "Invalid 'to' date parameter" };
    }
  }

  if (!rangeStart && !rangeEnd) {
    rangeStart = defaultStart;
    rangeEnd = new Date(defaultStart);
    rangeEnd.setUTCFullYear(rangeEnd.getUTCFullYear() + 1);
  } else if (rangeStart && !rangeEnd) {
    rangeEnd = new Date(rangeStart);
    rangeEnd.setUTCFullYear(rangeEnd.getUTCFullYear() + 1);
  } else if (!rangeStart && rangeEnd) {
    rangeStart = new Date(rangeEnd);
    rangeStart.setUTCFullYear(rangeStart.getUTCFullYear() - 1);
  }

  if (rangeStart > rangeEnd) {
    return { error: "Invalid date range parameters" };
  }

  const maxAllowedEnd = new Date(rangeStart.getTime() + MAX_RANGE_MS);
  if (rangeEnd > maxAllowedEnd) {
    rangeEnd = maxAllowedEnd;
  }

  return { rangeStart, rangeEnd };
}
