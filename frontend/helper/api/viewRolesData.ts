import axios, { AxiosRequestConfig } from "axios";
import { onSuccess } from "@/lib/Messages/NotifyMessages";
import api from "./axios";
import { IRoleRequest } from "@/helper/types/roleRequest";

interface ApiErrorPayload {
  message?: string;
  error?: string;
}

export type RoleRequestsListResponse =
  | IRoleRequest[]
  | { requests?: IRoleRequest[]; data?: IRoleRequest[]; total?: number };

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

/* ===================== CREATE ROLE REQUEST ===================== */
export const createRoleRequests = async <T = IRoleRequest>(
  token: string | undefined | null,
  requestedRole: string,
  successMessage = "Request sent successfully",
  errorMessage = "Failed to send role request",
): Promise<T> => {
  try {
    const { data } = await api.post<T>(
      "/role-requests",
      { requestedRole },
      getAuthConfig(token, { "Cache-Control": "no-store" }),
    );
    if (data && successMessage) {
      onSuccess(successMessage);
    }
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

/* ===================== GET ALL ROLE REQUESTS ===================== */
export const getAllRoleRequests = async <T = RoleRequestsListResponse>(
  token?: string | null,
  errorMessage = "Failed to fetch role requests",
): Promise<T> => {
  try {
    const { data } = await api.get<T>(
      "/role-requests",
      getAuthConfig(token, { "Cache-Control": "no-store" }),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

/* ===================== UPDATE ROLE REQUEST STATUS ===================== */
export const editRoleRequests = async <T = IRoleRequest>(
  token: string | undefined | null,
  id: string,
  status: string,
  comment = "",
  successMessage = "Request updated successfully",
  errorMessage = "Failed to update role request",
): Promise<T> => {
  try {
    const { data } = await api.patch<T>(
      `/role-requests/${encodeURIComponent(id)}`,
      { status, adminComment: comment },
      getAuthConfig(token),
    );
    if (data && successMessage) {
      onSuccess(successMessage);
    }
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

/* ===================== DELETE ROLE REQUEST ===================== */
export const DeleteRoleRequest = async <T = Record<string, unknown>>(
  token: string | undefined | null,
  id: string,
  successMessage = "Request deleted successfully",
  errorMessage = "Failed to delete role request",
): Promise<T> => {
  try {
    const { data } = await api.delete<T>(
      `/role-requests/${encodeURIComponent(id)}`,
      getAuthConfig(token),
    );
    if (successMessage) {
      onSuccess(successMessage);
    }
    return (data ?? {}) as T;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};
