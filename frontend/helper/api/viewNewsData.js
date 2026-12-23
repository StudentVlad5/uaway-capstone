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

/**
 * Safely parses the JSON payload inside FormData to detect create vs update.
 */
const getNewsIdFromFormData = (formData) => {
  const rawData = formData?.get("data");
  if (!rawData || typeof rawData !== "string") return null;

  try {
    const parsedData = JSON.parse(rawData);
    return parsedData?._id || parsedData?.id || null;
  } catch {
    return null;
  }
};

/* ===================== GET ALL ===================== */
export async function getNews(token, errorMessage = "Failed to fetch news") {
  try {
    const { data } = await api.get(
      "/news",
      getAuthConfig(token, { "Cache-Control": "no-store" }),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/* ===================== CREATE / UPDATE ===================== */
export async function saveNews(
  token,
  formData,
  successMessage = "Saved successfully",
  errorMessage,
) {
  const newsId = getNewsIdFromFormData(formData);
  const isUpdate = Boolean(newsId);
  const url = isUpdate ? `/news/${encodeURIComponent(newsId)}` : "/news";
  const fallbackError =
    errorMessage ||
    (isUpdate ? "Failed to update news" : "Failed to create news");

  try {
    // Let axios set multipart/form-data boundary automatically for FormData
    const config = getAuthConfig(token);
    const { data } = isUpdate
      ? await api.put(url, formData, config)
      : await api.post(url, formData, config);

    if (data) {
      onSuccess(successMessage);
    }
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, fallbackError));
  }
}

/* ===================== DELETE ===================== */
export async function deleteNews(
  token,
  id,
  successMessage = "Deleted successfully",
  errorMessage = "Failed to delete news",
) {
  try {
    const { data } = await api.delete(
      `/news/${encodeURIComponent(id)}`,
      getAuthConfig(token),
    );
    onSuccess(successMessage);
    return data ?? {};
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}
