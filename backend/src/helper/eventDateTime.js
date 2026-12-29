const DEFAULT_TIMEZONE = "Europe/Amsterdam";
const DEFAULT_DURATION_MINUTES = 120;

/**
 * Повертає зміщення часового поясу в мілісекундах для конкретного моменту UTC.
 */
function getTimezoneOffsetMs(utcDate, timeZone) {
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
  const asUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    Number(hour),
    Number(map.minute),
    Number(map.second),
  );

  return asUtc - utcDate.getTime();
}

/**
 * Обчислює startsAtUtc та endsAtUtc із локальної дати, часу ("18:30") та timezone.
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

  const [hhStr = "0", mmStr = "0"] = String(time).split(":");
  const hh = Number(hhStr) || 0;
  const mm = Number(mmStr) || 0;

  const year = d.getUTCFullYear();
  const month = d.getUTCMonth();
  const day = d.getUTCDate();

  // Початкова оцінка як UTC, потім коригуємо на фактичний offset у цільовій timezone
  const guessUtc = new Date(Date.UTC(year, month, day, hh, mm, 0));
  const offset1 = getTimezoneOffsetMs(guessUtc, timezone);
  let startsAtUtc = new Date(guessUtc.getTime() - offset1);

  // Повторна перевірка на випадок переходу DST саме в цю годину
  const offset2 = getTimezoneOffsetMs(startsAtUtc, timezone);
  if (offset2 !== offset1) {
    startsAtUtc = new Date(guessUtc.getTime() - offset2);
  }

  const endsAtUtc = new Date(
    startsAtUtc.getTime() + durationMinutes * 60 * 1000,
  );

  return { startsAtUtc, endsAtUtc };
}
