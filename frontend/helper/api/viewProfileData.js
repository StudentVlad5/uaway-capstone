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
 * Fetches the latest profile data for the authenticated user.
 */
export const refreshUserProfile = async (
  token,
  errorMessage = "Failed to load profile.",
) => {
  try {
    const { data } = await api.get(
      "/profile/user",
      getAuthConfig(token, { "Cache-Control": "no-store" }),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

/**
 * Updates the authenticated user's profile data.
 */
export const updateUserProfile = async (
  formData,
  token,
  errorMessage = "Failed to save profile.",
) => {
  try {
    const { data } = await api.put(
      "/profile/user",
      formData,
      getAuthConfig(token),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

/**
 * Uploads a new avatar image for the authenticated user.
 */
export const uploadUserAvatar = async (
  avatarFile,
  token,
  errorMessage = "Failed to upload avatar.",
) => {
  try {
    const uploadData = new FormData();
    uploadData.append("avatar", avatarFile);

    // Let axios set multipart/form-data boundary automatically for FormData
    const { data } = await api.post(
      "/profile/avatar",
      uploadData,
      getAuthConfig(token),
    );
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};
