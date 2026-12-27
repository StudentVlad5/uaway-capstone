import axios, { AxiosRequestConfig } from "axios";
import { onSuccess } from "@/lib/Messages/NotifyMessages";
import api from "./axios";
import { ICategory } from "@/helper/types/category";

interface ApiErrorPayload {
  message?: string;
  error?: string;
}

export interface ProductCategoryPayload extends Record<string, unknown> {
  _id?: string;
  id?: string;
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
export async function getProductCategories<T = ICategory[]>(
  token?: string | null,
  errorMessage = "Failed to fetch product categories",
): Promise<T> {
  try {
    const { data } = await api.get<T>(
      "/product-categories",
      getAuthConfig(token, { "Cache-Control": "no-store" }),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/* ===================== CREATE / UPDATE ===================== */
export async function saveProductCategory<T = ICategory>(
  token: string | undefined | null,
  payload: ProductCategoryPayload,
  successMessage = "Saved successfully",
  errorMessage?: string,
): Promise<T> {
  const categoryId = payload?._id || payload?.id;
  const isUpdate = Boolean(categoryId);
  const url = isUpdate
    ? `/product-categories/${encodeURIComponent(String(categoryId))}`
    : "/product-categories";
  const fallbackError =
    errorMessage ||
    (isUpdate
      ? "Failed to update product category"
      : "Failed to create product category");

  try {
    const config = getAuthConfig(token);
    const { data } = isUpdate
      ? await api.put<T>(url, payload, config)
      : await api.post<T>(url, payload, config);

    if (data) {
      onSuccess(successMessage);
    }
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, fallbackError));
  }
}

/* ===================== DELETE ===================== */
export async function deleteProductCategory<T = Record<string, unknown>>(
  token: string | undefined | null,
  id: string,
  successMessage = "Deleted successfully",
  errorMessage = "Failed to delete product category",
): Promise<T> {
  try {
    const { data } = await api.delete<T>(
      `/product-categories/${encodeURIComponent(id)}`,
      getAuthConfig(token),
    );
    onSuccess(successMessage);
    return (data ?? {}) as T;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}
