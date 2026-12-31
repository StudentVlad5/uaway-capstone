/**
 * Resolves event duration in minutes with consistent fallback order:
 * schedule/item -> parentEvent -> 120 (default).
 */
export function resolveDurationMinutes(scheduleOrItem, parentEvent = null) {
  const raw =
    scheduleOrItem?.durationMinutes ??
    parentEvent?.durationMinutes ??
    scheduleOrItem?.parentEvent?.durationMinutes ??
    120;

  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : 120;
}
