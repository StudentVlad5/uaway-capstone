import axios, { AxiosRequestConfig } from "axios";
import api from "./axios";
import { ISpecialist } from "@/helper/types/specialist";

interface ApiErrorPayload {
  message?: string;
  error?: string;
}

/**
 * Builds auth header config if a token is explicitly provided.
 * Falls back to the cookie token via the axios request interceptor.
 */
const getAuthConfig = (token?: string | null): AxiosRequestConfig =>
  token ? { headers: { Authorization: `Bearer ${token}` } } : {};

/**
 * Extracts a readable error message from an Axios error response.
 */
const extractErrorMessage = (
  error: unknown,
  fallbackMessage: string,
): string => {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    const status = error.response?.status;
    const serverMessage =
      error.response?.data?.message || error.response?.data?.error;

    if (serverMessage) return serverMessage;
    return status ? `${fallbackMessage} (HTTP ${status})` : fallbackMessage;
  }

  return fallbackMessage;
};

/**
 * Toggles a specialist in the current user's favorites list.
 */
export async function toggleFavoriteSpecialist<T = { favorites?: string[] }>(
  token: string | undefined | null,
  id: string,
  errorMessage = "Failed to update favorites",
): Promise<T> {
  try {
    const { data } = await api.post<T>(
      "/users/favorites/toggle",
      { specialistId: id },
      getAuthConfig(token),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/**
 * Fetches all favorite specialists for the current user.
 */
export async function getAllFavoriteSpecialists<T = ISpecialist[]>(
  token: string | undefined | null,
  errorMessage = "Failed to fetch favorite specialists",
): Promise<T> {
  try {
    const { data } = await api.get<T>("/users/favorites", getAuthConfig(token));
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/**
 * Fetches IDs of all favorite specialists for the current user.
 */
export async function getAllFavoriteSpecialistsIds<T = string[]>(
  token: string | undefined | null,
  errorMessage = "Failed to fetch favorite specialist IDs",
): Promise<T> {
  try {
    const { data } = await api.get<T>(
      "/users/favorites-ids",
      getAuthConfig(token),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}
