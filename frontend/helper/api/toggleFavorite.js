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
 * Toggles a specialist in the current user's favorites list.
 */
export async function toggleFavoriteSpecialist(
  token,
  id,
  errorMessage = "Failed to update favorites",
) {
  try {
    const { data } = await api.post(
      "/users/favorites/toggle",
      { specialistId: id },
      getAuthConfig(token),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/**
 * Fetches all favorite specialists for the current user.
 */
export async function getAllFavoriteSpecialists(
  token,
  errorMessage = "Failed to fetch favorite specialists",
) {
  try {
    const { data } = await api.get("/users/favorites", getAuthConfig(token));
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/**
 * Fetches IDs of all favorite specialists for the current user.
 */
export async function getAllFavoriteSpecialistsIds(
  token,
  errorMessage = "Failed to fetch favorite specialist IDs",
) {
  try {
    const { data } = await api.get(
      "/users/favorites-ids",
      getAuthConfig(token),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}
