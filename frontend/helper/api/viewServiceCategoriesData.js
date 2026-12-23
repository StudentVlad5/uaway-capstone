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
export async function getServiceCategories(
  token,
  errorMessage = "Failed to fetch service categories",
) {
  try {
    const { data } = await api.get(
      "/service-categories",
      getAuthConfig(token, { "Cache-Control": "no-store" }),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/* ===================== CREATE / UPDATE ===================== */
export async function saveServiceCategory(
  token,
  payload,
  successMessage = "Saved successfully",
  errorMessage,
) {
  const categoryId = payload?._id || payload?.id;
  const isUpdate = Boolean(categoryId);
  const url = isUpdate
    ? `/service-categories/${encodeURIComponent(categoryId)}`
    : "/service-categories";
  const fallbackError =
    errorMessage ||
    (isUpdate
      ? "Failed to update service category"
      : "Failed to create service category");

  try {
    const config = getAuthConfig(token);
    const { data } = isUpdate
      ? await api.put(url, payload, config)
      : await api.post(url, payload, config);

    if (data && successMessage) {
      onSuccess(successMessage);
    }
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, fallbackError));
  }
}

/* ===================== DELETE ===================== */
export async function deleteServiceCategory(
  token,
  id,
  successMessage = "Deleted successfully",
  errorMessage = "Failed to delete service category",
) {
  try {
    const { data } = await api.delete(
      `/service-categories/${encodeURIComponent(id)}`,
      getAuthConfig(token),
    );
    if (successMessage) {
      onSuccess(successMessage);
    }
    return data ?? {};
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}
