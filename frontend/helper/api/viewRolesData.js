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

/* ===================== CREATE ROLE REQUEST ===================== */
export const createRoleRequests = async (
  token,
  requestedRole,
  successMessage = "Request sent successfully",
  errorMessage = "Failed to send role request",
) => {
  try {
    const { data } = await api.post(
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
export const getAllRoleRequests = async (
  token,
  errorMessage = "Failed to fetch role requests",
) => {
  try {
    const { data } = await api.get(
      "/role-requests",
      getAuthConfig(token, { "Cache-Control": "no-store" }),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

/* ===================== UPDATE ROLE REQUEST STATUS ===================== */
export const editRoleRequests = async (
  token,
  id,
  status,
  comment = "",
  successMessage = "Request updated successfully",
  errorMessage = "Failed to update role request",
) => {
  try {
    const { data } = await api.patch(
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
export const DeleteRoleRequest = async (
  token,
  id,
  successMessage = "Request deleted successfully",
  errorMessage = "Failed to delete role request",
) => {
  try {
    const { data } = await api.delete(
      `/role-requests/${encodeURIComponent(id)}`,
      getAuthConfig(token),
    );
    if (successMessage) {
      onSuccess(successMessage);
    }
    return data ?? {};
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};
