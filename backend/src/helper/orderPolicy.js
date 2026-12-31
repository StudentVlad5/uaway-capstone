export function canManageEvent(user, event) {
  return (
    user?.role === "admin" ||
    Boolean(
      user?.role === "seller" &&
      user.id &&
      event?.author &&
      String(event.author) === user.id,
    )
  );
}

export function seatCount(value) {
  if (typeof value === "string" && /^[1-9]\d*$/.test(value))
    value = Number(value);
  if (!Number.isSafeInteger(value) || value < 1)
    throw new Error("Invalid bookingSeats");
  return value;
}

export function adjustSeats(slot, delta) {
  const next = slot.booking + delta;
  if (
    !Number.isSafeInteger(delta) ||
    !Number.isSafeInteger(next) ||
    next < 0 ||
    next > slot.seats ||
    (delta > 0 && slot.status !== "active")
  ) {
    throw new Error("Invalid reservation or insufficient seats");
  }
  slot.booking = next;
  slot.vacancies = slot.seats - next;
}

export function orderQuery({ page = 1, limit = 20, search = "" }) {
  const valid = (n) =>
    typeof n === "number" || (typeof n === "string" && /^[1-9]\d*$/.test(n));
  if (
    ![page, limit].every(
      (n) => valid(n) && Number.isSafeInteger(+n) && +n > 0,
    ) ||
    +limit > 100 ||
    +page > 100000 ||
    typeof search !== "string" ||
    search.length > 80
  )
    return null;
  const literal = search.trim().replace(/[.*+?^{}$()|[\]\\]/g, "\\$&");
  return {
    page: +page,
    limit: +limit,
    rx: literal ? new RegExp(literal, "i") : null,
  };
}

export function canReserve(slot, now = Date.now()) {
  if (!slot || slot.status !== "active" || !slot.startsAtUtc) return false;
  const start =
    slot.startsAtUtc instanceof Date
      ? slot.startsAtUtc.getTime()
      : new Date(slot.startsAtUtc).getTime();
  return Number.isFinite(start) && start > now;
}
