import axios, { AxiosRequestConfig } from "axios";
import { onSuccess } from "@/lib/Messages/NotifyMessages";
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

/* ===================== GET ALL ===================== */
export async function getSpecialists<T = ISpecialist[]>(
  token?: string | null,
  errorMessage = "Failed to fetch specialists",
): Promise<T> {
  try {
    const { data } = await api.get<T>(
      "/specialists",
      getAuthConfig(token, { "Cache-Control": "no-store" }),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/* ===================== CREATE ===================== */
export async function createSpecialist<T = ISpecialist>(
  token: string | undefined | null,
  formData: FormData,
  successMessage = "Specialist created successfully",
  errorMessage = "Failed to create specialist",
): Promise<T> {
  try {
    // Let axios set multipart/form-data boundary automatically for FormData
    const { data } = await api.post<T>(
      "/specialists",
      formData,
      getAuthConfig(token),
    );
    if (data && successMessage) onSuccess(successMessage);
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/* ===================== UPDATE ===================== */
export async function updateSpecialist<T = ISpecialist>(
  token: string | undefined | null,
  id: string,
  formData: FormData,
  successMessage = "Specialist updated successfully",
  errorMessage = "Failed to update specialist",
): Promise<T> {
  try {
    // Let axios set multipart/form-data boundary automatically for FormData
    const { data } = await api.put<T>(
      `/specialists/${encodeURIComponent(id)}`,
      formData,
      getAuthConfig(token),
    );
    if (data && successMessage) onSuccess(successMessage);
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/* ===================== HIDE (SOFT DELETE) ===================== */
export async function hideSpecialist<T = ISpecialist>(
  token: string | undefined | null,
  id: string,
  successMessage = "Specialist status changed",
  errorMessage = "Failed to hide specialist",
): Promise<T> {
  try {
    const { data } = await api.patch<T>(
      `/specialists/${encodeURIComponent(id)}/hide`,
      undefined,
      getAuthConfig(token),
    );
    if (data && successMessage) onSuccess(successMessage);
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/* ===================== DELETE ===================== */
export async function deleteSpecialist<T = Record<string, unknown>>(
  token: string | undefined | null,
  id: string,
  successMessage = "Specialist deleted successfully",
  errorMessage = "Failed to delete specialist",
): Promise<T> {
  try {
    const { data } = await api.delete<T>(
      `/specialists/${encodeURIComponent(id)}`,
      getAuthConfig(token),
    );
    if (data && successMessage) onSuccess(successMessage);
    return (data ?? {}) as T;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/* ===================== MODERATE ===================== */
export async function moderateSpecialist<T = ISpecialist>(
  token: string | undefined | null,
  id: string,
  status: string,
  reason = "",
  successMessage = "Specialist moderated successfully",
  errorMessage = "Failed to moderate specialist",
): Promise<T> {
  try {
    const { data } = await api.patch<T>(
      `/specialists/${encodeURIComponent(id)}/moderation`,
      {
        status,
        reason: typeof reason === "string" ? reason.trim() : "",
      },
      getAuthConfig(token),
    );
    if (data && successMessage) onSuccess(successMessage);
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}
