export const SERVICE_REQUEST_STATUSES = [
  "searching",
  "accepted",
  "in_progress",
  "completed",
  "cancelled",
  "no_masters",
  "disputed",
];

export const SERVICE_REQUEST_TRANSITIONS = {
  searching: ["accepted", "cancelled", "no_masters"],
  accepted: ["in_progress", "completed", "cancelled", "disputed"],
  in_progress: ["completed", "cancelled", "disputed"],
  completed: [],
  cancelled: [],
  no_masters: [],
  disputed: ["completed", "cancelled"],
};

export function canTransitionServiceRequest(from, to) {
  return SERVICE_REQUEST_TRANSITIONS[from]?.includes(to) ?? false;
}

export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function parsePagination(query, defaultLimit = 20, maxLimit = 100) {
  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);
  const page =
    Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(maxLimit, Math.floor(rawLimit))
      : defaultLimit;
  return { page, limit, skip: (page - 1) * limit };
}

export function buildSafeSearchRegex(rawSearch, maxLength = 80) {
  const search = String(rawSearch || "").trim();
  if (!search) return { regex: null, error: null };
  if (search.length > maxLength) {
    return {
      regex: null,
      error: `Search query must be at most ${maxLength} characters`,
    };
  }
  return { regex: new RegExp(escapeRegex(search), "i"), error: null };
}
