import axios, { AxiosRequestConfig } from "axios";
import api from "./axios";
import { UserProfile } from "@/helper/types/userData";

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
 * Fetches the latest profile data for the authenticated user.
 */
export const refreshUserProfile = async <T = UserProfile>(
  token?: string | null,
  errorMessage = "Failed to load profile.",
): Promise<T> => {
  try {
    const { data } = await api.get<T>(
      "/profile/user",
      getAuthConfig(token, { "Cache-Control": "no-store" }),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

/**
 * Updates the authenticated user's profile data.
 */
export const updateUserProfile = async <T = UserProfile>(
  formData: FormData | Record<string, unknown>,
  token?: string | null,
  errorMessage = "Failed to save profile.",
): Promise<T> => {
  try {
    const { data } = await api.put<T>(
      "/profile/user",
      formData,
      getAuthConfig(token),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

/**
 * Uploads a new avatar image for the authenticated user.
 */
export const uploadUserAvatar = async <
  T = { avatarUrl?: string; url?: string },
>(
  avatarFile: File | Blob,
  token?: string | null,
  errorMessage = "Failed to upload avatar.",
): Promise<T> => {
  try {
    const uploadData = new FormData();
    uploadData.append("avatar", avatarFile);

    // Let axios set multipart/form-data boundary automatically for FormData
    const { data } = await api.post<T>(
      "/profile/avatar",
      uploadData,
      getAuthConfig(token),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};
