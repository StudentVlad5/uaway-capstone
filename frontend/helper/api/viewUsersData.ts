import axios, { AxiosRequestConfig } from "axios";
import api from "./axios";
import { UserProfile } from "@/helper/types/userData";

interface ApiErrorPayload {
  message?: string;
  error?: string;
}

export interface UsersListResponse {
  data?: UserProfile[];
  users?: UserProfile[];
  total?: number;
  page?: number;
  totalPages?: number;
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
 * Fetches a paginated list of users with optional search query.
 */
export const getAllUsers = async <T = UsersListResponse>(
  token?: string | null,
  page?: number | null,
  search?: string | null,
  errorMessage = "Failed to fetch users",
): Promise<T> => {
  try {
    const params: Record<string, string | number> = {};
    if (page !== undefined && page !== null) params.page = page;
    if (search !== undefined && search !== null && search !== "") {
      params.search = search;
    }

    const { data } = await api.get<T>("/users", {
      ...getAuthConfig(token),
      params,
    });
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

/**
 * Updates user data by ID.
 */
export const editUserData = async <T = UserProfile>(
  token: string | undefined | null,
  id: string,
  formData: FormData | object,
  errorMessage = "Failed to save user",
): Promise<T> => {
  try {
    const { data } = await api.patch<T>(
      `/users/${encodeURIComponent(id)}`,
      formData,
      getAuthConfig(token),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

/**
 * Deletes a user by ID. Returns { success: true } on 204 No Content.
 */
export const DeleteUserData = async <T = { success: boolean }>(
  token: string | undefined | null,
  id: string,
  errorMessage = "Failed to delete user",
): Promise<T | { success: true }> => {
  try {
    const response = await api.delete<T>(
      `/users/${encodeURIComponent(id)}`,
      getAuthConfig(token),
    );
    return response.status !== 204 ? response.data : { success: true };
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};
