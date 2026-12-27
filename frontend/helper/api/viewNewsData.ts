import axios, { AxiosRequestConfig } from "axios";
import { onSuccess } from "@/lib/Messages/NotifyMessages";
import api from "./axios";
import { INews } from "@/helper/types/news";

interface ApiErrorPayload {
  message?: string;
  error?: string;
}

interface NewsPayloadRef {
  _id?: string;
  id?: string;
}

export type NewsListResponse = {
  news?: INews[];
  data?: INews[];
  total?: number;
  totalNews?: number;
};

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
 * Safely parses the JSON payload inside FormData to detect create vs update.
 */
const getNewsIdFromFormData = (formData: FormData): string | null => {
  const rawData = formData?.get("data");
  if (!rawData || typeof rawData !== "string") return null;

  try {
    const parsedData = JSON.parse(rawData) as NewsPayloadRef;
    return parsedData?._id || parsedData?.id || null;
  } catch {
    return null;
  }
};

/* ===================== GET ALL ===================== */
export async function getNews<T = NewsListResponse>(
  token?: string | null,
  errorMessage = "Failed to fetch news",
): Promise<T> {
  try {
    const { data } = await api.get<T>(
      "/news",
      getAuthConfig(token, { "Cache-Control": "no-store" }),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/* ===================== CREATE / UPDATE ===================== */
export async function saveNews<T = INews>(
  token: string | undefined | null,
  formData: FormData,
  successMessage = "Saved successfully",
  errorMessage?: string,
): Promise<T> {
  const newsId = getNewsIdFromFormData(formData);
  const isUpdate = Boolean(newsId);
  const url = isUpdate
    ? `/news/${encodeURIComponent(String(newsId))}`
    : "/news";
  const fallbackError =
    errorMessage ||
    (isUpdate ? "Failed to update news" : "Failed to create news");

  try {
    // Let axios set multipart/form-data boundary automatically for FormData
    const config = getAuthConfig(token);
    const { data } = isUpdate
      ? await api.put<T>(url, formData, config)
      : await api.post<T>(url, formData, config);

    if (data) {
      onSuccess(successMessage);
    }
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, fallbackError));
  }
}

/* ===================== DELETE ===================== */
export async function deleteNews<T = Record<string, unknown>>(
  token: string | undefined | null,
  id: string,
  successMessage = "Deleted successfully",
  errorMessage = "Failed to delete news",
): Promise<T> {
  try {
    const { data } = await api.delete<T>(
      `/news/${encodeURIComponent(id)}`,
      getAuthConfig(token),
    );
    onSuccess(successMessage);
    return (data ?? {}) as T;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}
