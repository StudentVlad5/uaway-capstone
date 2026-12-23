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
export async function getSpecialists(
  token,
  errorMessage = "Failed to fetch specialists",
) {
  try {
    const { data } = await api.get(
      "/specialists",
      getAuthConfig(token, { "Cache-Control": "no-store" }),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/* ===================== CREATE ===================== */
export async function createSpecialist(
  token,
  formData,
  successMessage = "Specialist created successfully",
  errorMessage = "Failed to create specialist",
) {
  try {
    // Let axios set multipart/form-data boundary automatically for FormData
    const { data } = await api.post(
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
export async function updateSpecialist(
  token,
  id,
  formData,
  successMessage = "Specialist updated successfully",
  errorMessage = "Failed to update specialist",
) {
  try {
    // Let axios set multipart/form-data boundary automatically for FormData
    const { data } = await api.put(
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
export async function hideSpecialist(
  token,
  id,
  successMessage = "Specialist status changed",
  errorMessage = "Failed to hide specialist",
) {
  try {
    const { data } = await api.patch(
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
export async function deleteSpecialist(
  token,
  id,
  successMessage = "Specialist deleted successfully",
  errorMessage = "Failed to delete specialist",
) {
  try {
    const { data } = await api.delete(
      `/specialists/${encodeURIComponent(id)}`,
      getAuthConfig(token),
    );
    if (data && successMessage) onSuccess(successMessage);
    return data ?? {};
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/* ===================== MODERATE ===================== */
export async function moderateSpecialist(
  token,
  id,
  status,
  reason = "",
  successMessage = "Specialist moderated successfully",
  errorMessage = "Failed to moderate specialist",
) {
  try {
    const { data } = await api.patch(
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
