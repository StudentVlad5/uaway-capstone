import axios, { AxiosRequestConfig } from "axios";
import api from "./axios";
import { IOrdersResponse } from "@/helper/types/orders";

interface ApiErrorPayload {
  message?: string;
  error?: string;
}

/**
 * Builds auth header config if a token is explicitly provided.
 * Falls back to the cookie token via the axios request interceptor.
 */
const getAuthConfig = (
  token?: string | null,
  extraHeaders: Record<string, string> = {},
): AxiosRequestConfig => {
  const headers: Record<string, string> = { ...extraHeaders };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return Object.keys(headers).length ? { headers } : {};
};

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
 * Fetches paginated orders for the current user/admin.
 */
export async function getAllOrders<T = IOrdersResponse>(
  token?: string | null,
  page?: number | null,
  limit?: number | null,
  errorMessage = "Failed to fetch orders",
): Promise<T> {
  try {
    const params: Record<string, number> = {};
    if (page !== undefined && page !== null) params.page = page;
    if (limit !== undefined && limit !== null) params.limit = limit;

    const { data } = await api.get<T>("/orders", {
      ...getAuthConfig(token, { "Cache-Control": "no-store" }),
      params,
    });
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}
