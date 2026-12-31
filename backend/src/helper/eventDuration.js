export const MIN_DURATION_MINUTES = 1;
export const MAX_DURATION_MINUTES = 10080;
export const DEFAULT_DURATION_MINUTES = 120;

/**
 * Resolves event duration in minutes with consistent fallback order:
 * item/schedule -> parentEvent -> item.parentEvent -> 120 (default).
 * Only accepts valid integers within [1, 10080].
 */
export function resolveDurationMinutes(item, parentEvent = null) {
  const candidates = [
    item?.durationMinutes,
    parentEvent?.durationMinutes,
    item?.parentEvent?.durationMinutes,
  ];

  for (const value of candidates) {
    if (
      Number.isInteger(value) &&
      value >= MIN_DURATION_MINUTES &&
      value <= MAX_DURATION_MINUTES
    ) {
      return value;
    }
  }

  return DEFAULT_DURATION_MINUTES;
}
