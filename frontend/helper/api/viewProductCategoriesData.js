import { onSuccess } from "@/lib/Messages/NotifyMessages";
import api from "./axios";

/**
 * Builds auth header config if a token is explicitly provided.
 * Falls back to the cookie token via the axios request interceptor.
 */
const getAuthConfig = (token, extraHeaders = {}) => {
  const headers = { ...extraHeaders };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return Object.keys(headers).length ? { headers } : {};
};

/**
 * Extracts a readable error message from an Axios error response.
 */
const extractErrorMessage = (error, fallbackMessage) => {
  const status = error?.response?.status;
  const serverMessage =
    error?.response?.data?.message || error?.response?.data?.error;

  if (serverMessage) return serverMessage;
  return status ? `${fallbackMessage} (HTTP ${status})` : fallbackMessage;
};

/* ===================== GET ALL ===================== */
export async function getProductCategories(
  token,
  errorMessage = "Failed to fetch product categories",
) {
  try {
    const { data } = await api.get(
      "/product-categories",
      getAuthConfig(token, { "Cache-Control": "no-store" }),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/* ===================== CREATE / UPDATE ===================== */
export async function saveProductCategory(
  token,
  payload,
  successMessage = "Saved successfully",
  errorMessage,
) {
  const categoryId = payload?._id || payload?.id;
  const isUpdate = Boolean(categoryId);
  const url = isUpdate
    ? `/product-categories/${encodeURIComponent(categoryId)}`
    : "/product-categories";
  const fallbackError =
    errorMessage ||
    (isUpdate
      ? "Failed to update product category"
      : "Failed to create product category");

  try {
    const config = getAuthConfig(token);
    const { data } = isUpdate
      ? await api.put(url, payload, config)
      : await api.post(url, payload, config);

    if (data) {
      onSuccess(successMessage);
    }
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, fallbackError));
  }
}

/* ===================== DELETE ===================== */
export async function deleteProductCategory(
  token,
  id,
  successMessage = "Deleted successfully",
  errorMessage = "Failed to delete product category",
) {
  try {
    const { data } = await api.delete(
      `/product-categories/${encodeURIComponent(id)}`,
      getAuthConfig(token),
    );
    onSuccess(successMessage);
    return data ?? {};
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}
