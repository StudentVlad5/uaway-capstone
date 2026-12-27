import axios, { AxiosRequestConfig } from "axios";
import { onSuccess } from "@/lib/Messages/NotifyMessages";
import api from "./axios";
import { IEvent } from "@/helper/types/event";

export type EventsListResponse = {
  events?: IEvent[];
  data?: IEvent[];
  total?: number;
};

interface ApiErrorPayload {
  message?: string;
}

interface EventRef {
  _id?: string;
}

const getAuthConfig = (token?: string | null): AxiosRequestConfig =>
  token ? { headers: { Authorization: `Bearer ${token}` } } : {};

const extractErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    return error.response?.data?.message || error.message || fallback;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
};

export const getEvents = async <T = EventsListResponse>(
  token: string | undefined | null,
  page = 1,
  limit = 10,
  search = "",
  errorMessage = "Failed to fetch events.",
): Promise<T> => {
  try {
    const { data } = await api.get<T>("/events", {
      ...getAuthConfig(token),
      params: {
        page: page ?? 1,
        limit: limit ?? 10,
        search: search ?? "",
      },
    });
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

export const deleteEvent = async <T = Record<string, unknown>>(
  token: string | undefined | null,
  id: string,
  successMessage = "Deleted successfully",
  errorMessage = "Failed to delete event.",
): Promise<T> => {
  try {
    const { data } = await api.delete<T>(`/events/${id}`, getAuthConfig(token));
    onSuccess(successMessage);
    return (data ?? {}) as T;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

export const SaveEvent = async <T = IEvent>(
  token: string | undefined | null,
  event: EventRef | null | undefined,
  formData: FormData,
  successMessage = "Saved successfully",
  errorMessage = "Failed to save event.",
): Promise<T> => {
  try {
    const url = event?._id ? `/events/${event._id}` : "/events";
    const config = getAuthConfig(token);

    // Let axios set multipart/form-data boundary automatically for FormData
    const { data } = event?._id
      ? await api.put<T>(url, formData, config)
      : await api.post<T>(url, formData, config);

    if (data) onSuccess(successMessage);
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};
