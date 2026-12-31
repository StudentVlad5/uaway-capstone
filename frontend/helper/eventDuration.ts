export function parseLegacyDuration(value: unknown): number | null {
  if (value == null) return null;

  const raw = String(value).trim().toLowerCase().replace(",", ".");
  if (!raw) return null;

  const hours = raw.match(
    /^(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h|год)(?:\s*(\d+)\s*(?:minutes?|mins?|m|хв))?$/,
  );
  if (hours) {
    const total = Number(hours[1]) * 60 + Number(hours[2] ?? 0);
    return Number.isInteger(total) && total >= 1 && total <= 10080
      ? total
      : null;
  }

  const minutes = raw.match(/^(\d+)\s*(?:minutes?|mins?|m|хв)?$/);
  if (!minutes) return null;

  const total = Number(minutes[1]);
  return total >= 1 && total <= 10080 ? total : null;
}
