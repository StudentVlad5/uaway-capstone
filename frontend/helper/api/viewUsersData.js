import api from "./axios";

/**
 * Builds auth header config if a token is explicitly provided.
 * Falls back to the cookie token via the axios request interceptor.
 */
const getAuthConfig = (token) =>
  token ? { headers: { Authorization: `Bearer ${token}` } } : {};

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
 * Fetches a paginated list of users with optional search query.
 */
export const getAllUsers = async (
  token,
  page,
  search,
  errorMessage = "Failed to fetch users",
) => {
  try {
    const params = {};
    if (page !== undefined && page !== null) params.page = page;
    if (search !== undefined && search !== null && search !== "") {
      params.search = search;
    }

    const { data } = await api.get("/users", {
      ...getAuthConfig(token),
      params,
    });
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

/**
 * Updates user data by ID.
 */
export const editUserData = async (
  token,
  id,
  formData,
  errorMessage = "Failed to save user",
) => {
  try {
    const { data } = await api.patch(
      `/users/${encodeURIComponent(id)}`,
      formData,
      getAuthConfig(token),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

/**
 * Deletes a user by ID. Returns { success: true } on 204 No Content.
 */
export const DeleteUserData = async (
  token,
  id,
  errorMessage = "Failed to delete user",
) => {
  try {
    const response = await api.delete(
      `/users/${encodeURIComponent(id)}`,
      getAuthConfig(token),
    );
    return response.status !== 204 ? response.data : { success: true };
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};
