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

// Re-export shared helpers to keep a single source of truth without breaking existing imports
export {
  escapeRegex,
  parsePagination,
  buildSafeSearchRegex,
} from "./queryHelpers.js";
