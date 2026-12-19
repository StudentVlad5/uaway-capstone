import { BASE_URL } from "../CONST";

export interface IEventScheduleLocation {
  city: string;
  address: string;
}

export interface IEventSchedule {
  _id?: string;
  eventId: string | { _id: string; title?: Record<string, string> };
  author?: string;
  specialist?: string;
  rrule: string;
  time: string;
  timezone?: string;
  startDate: string;
  endDate?: string | null;
  price: number;
  seats: number;
  type: "online" | "location";
  location: IEventScheduleLocation;
  excludedDates?: string[];
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
  languages?: string[];
}

export interface EventSchedulePayload {
  eventId: string;
  specialist?: string;
  rrule: string;
  time: string;
  timezone?: string;
  startDate: string;
  endDate?: string | null;
  price: number;
  seats: number;
  type: "online" | "location";
  location: IEventScheduleLocation;
  excludedDates?: string[];
  isActive?: boolean;
}

async function handleScheduleResponse<T>(
  res: Response,
  fallbackMessage: string,
): Promise<T> {
  if (!res.ok) {
    const errData = await res.json().catch(() => null);
    const serverMessage = errData?.message || errData?.error;
    throw new Error(serverMessage || `${fallbackMessage} (HTTP ${res.status})`);
  }
  return res.json() as Promise<T>;
}

/**
 * Fetch all event schedules (optionally filtered by eventId or isActive).
 */
export async function getEventSchedules(
  token: string,
  params: { eventId?: string; isActive?: boolean } = {},
): Promise<{ data: IEventSchedule[]; total: number }> {
  const query = new URLSearchParams();
  if (params.eventId) query.append("eventId", params.eventId);
  if (params.isActive !== undefined) {
    query.append("isActive", String(params.isActive));
  }

  const queryString = query.toString();
  const url = `${BASE_URL}/event-schedules${queryString ? `?${queryString}` : ""}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  return handleScheduleResponse(res, "Failed to fetch event schedules");
}

/**
 * Create a new recurring event schedule rule.
 */
export async function createEventSchedule(
  token: string,
  payload: EventSchedulePayload,
): Promise<{ data: IEventSchedule }> {
  const res = await fetch(`${BASE_URL}/event-schedules`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  return handleScheduleResponse(res, "Failed to create event schedule");
}

/**
 * Update an existing event schedule rule.
 */
export async function updateEventSchedule(
  token: string,
  id: string,
  payload: Partial<EventSchedulePayload>,
): Promise<{ data: IEventSchedule }> {
  const res = await fetch(
    `${BASE_URL}/event-schedules/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    },
  );

  return handleScheduleResponse(res, "Failed to update event schedule");
}

/**
 * Delete an event schedule rule.
 * Already materialized ActiveEvents with bookings remain intact.
 */
export async function deleteEventSchedule(
  token: string,
  id: string,
): Promise<{ message: string; data: IEventSchedule }> {
  const res = await fetch(
    `${BASE_URL}/event-schedules/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );

  return handleScheduleResponse(res, "Failed to delete event schedule");
}
