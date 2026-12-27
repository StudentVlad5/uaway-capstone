import axios from "axios";
import Cookies from "js-cookie";
import { BASE_URL } from "../CONST";
import { onSuccess } from "@/lib/Messages/NotifyMessages";

import { IActiveEvent } from "@/helper/types/activeEvent";

export type ActiveEventsListResponse =
  | IActiveEvent[]
  | { data?: IActiveEvent[]; total?: number };

export type ActiveEventQueryParams = Record<string, unknown>;

const handleAuthError = (error: unknown): never => {
  if (axios.isAxiosError(error) && error.response?.status === 401) {
    Cookies.remove("accessToken");
  }
  throw error;
};

/**
 * Fetch paginated and filtered list of scheduled events
 */
export const getActiveEvents = async <T = ActiveEventsListResponse>(
  token: string,
  params?: ActiveEventQueryParams,
): Promise<T> => {
  try {
    const response = await axios.get<T>(`${BASE_URL}/active-events`, {
      headers: { Authorization: `Bearer ${token}` },
      params,
    });
    return response.data;
  } catch (error) {
    return handleAuthError(error);
  }
};

/**
 * Create or update a scheduled event session
 */
export const saveActiveEvent = async <T = IActiveEvent>(
  token: string | null,
  id: string | null | undefined,
  data: Record<string, unknown>,
  successMessage = "Saved successfully",
): Promise<T> => {
  try {
    const response = id
      ? await axios.put<T>(`${BASE_URL}/active-events/${id}`, data, {
          headers: { Authorization: `Bearer ${token}` },
        })
      : await axios.post<T>(`${BASE_URL}/active-events`, data, {
          headers: { Authorization: `Bearer ${token}` },
        });

    if (response.data) {
      onSuccess(successMessage);
    }
    return response.data;
  } catch (error) {
    return handleAuthError(error);
  }
};

/**
 * Delete a scheduled event session
 */
export const deleteActiveEvent = async <T = unknown>(
  token: string,
  id: string,
  successMessage = "Deleted successfully",
): Promise<T> => {
  try {
    const response = await axios.delete<T>(`${BASE_URL}/active-events/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (response.data) {
      onSuccess(successMessage);
    }
    return response.data;
  } catch (error) {
    return handleAuthError(error);
  }
};

/**
 * Fetch a single scheduled event by ID
 */
export const getActiveEventById = async <T = IActiveEvent>(
  token: string,
  id: string,
): Promise<T> => {
  try {
    const response = await axios.get<T>(`${BASE_URL}/active-events/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.data;
  } catch (error) {
    return handleAuthError(error);
  }
};
