import axios from "axios";
import api from "./axios";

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

/**
 * Builds auth header config if a token is explicitly provided.
 * Falls back to the cookie token via the axios request interceptor.
 */
const getAuthConfig = (token?: string) =>
  token ? { headers: { Authorization: `Bearer ${token}` } } : {};

/**
 * Extracts a readable error message from an Axios error response.
 */
const extractErrorMessage = (
  error: unknown,
  fallbackMessage: string,
): string => {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const serverMessage =
      error.response?.data?.message || error.response?.data?.error;

    if (typeof serverMessage === "string" && serverMessage.trim()) {
      return serverMessage;
    }
    return status ? `${fallbackMessage} (HTTP ${status})` : fallbackMessage;
  }

  return error instanceof Error ? error.message : fallbackMessage;
};

/**
 * Fetch all event schedules (optionally filtered by eventId or isActive).
 */
export async function getEventSchedules(
  token: string,
  params: { eventId?: string; isActive?: boolean } = {},
  errorMessage = "Failed to fetch event schedules",
): Promise<{ data: IEventSchedule[]; total: number }> {
  try {
    const cleanParams: Record<string, string | boolean> = {};
    if (params.eventId) cleanParams.eventId = params.eventId;
    if (params.isActive !== undefined) cleanParams.isActive = params.isActive;

    const { data } = await api.get<{ data: IEventSchedule[]; total: number }>(
      "/event-schedules",
      {
        ...getAuthConfig(token),
        params: cleanParams,
      },
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/**
 * Create a new recurring event schedule rule.
 */
export async function createEventSchedule(
  token: string,
  payload: EventSchedulePayload,
  errorMessage = "Failed to create event schedule",
): Promise<{ data: IEventSchedule }> {
  try {
    const { data } = await api.post<{ data: IEventSchedule }>(
      "/event-schedules",
      payload,
      getAuthConfig(token),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/**
 * Update an existing event schedule rule.
 */
export async function updateEventSchedule(
  token: string,
  id: string,
  payload: Partial<EventSchedulePayload>,
  errorMessage = "Failed to update event schedule",
): Promise<{ data: IEventSchedule }> {
  try {
    const { data } = await api.patch<{ data: IEventSchedule }>(
      `/event-schedules/${encodeURIComponent(id)}`,
      payload,
      getAuthConfig(token),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/**
 * Delete an event schedule rule.
 * Already materialized ActiveEvents with bookings remain intact.
 */
export async function deleteEventSchedule(
  token: string,
  id: string,
  errorMessage = "Failed to delete event schedule",
): Promise<{ message: string; data: IEventSchedule }> {
  try {
    const { data } = await api.delete<{
      message: string;
      data: IEventSchedule;
    }>(`/event-schedules/${encodeURIComponent(id)}`, getAuthConfig(token));
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}
