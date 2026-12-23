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
 * Fetches paginated orders for the current user/admin.
 */
export async function getAllOrders(
  token,
  page,
  limit,
  errorMessage = "Failed to fetch orders",
) {
  try {
    const params = {};
    if (page !== undefined && page !== null) params.page = page;
    if (limit !== undefined && limit !== null) params.limit = limit;

    const { data } = await api.get("/orders", {
      ...getAuthConfig(token, { "Cache-Control": "no-store" }),
      params,
    });
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}
