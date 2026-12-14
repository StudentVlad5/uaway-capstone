import axios from "axios";
import Cookies from "js-cookie";
import { BASE_URL } from "../CONST";
import { onSuccess } from "@/lib/Messages/NotifyMessages";

const handleAuthError = (error) => {
  if (error?.response?.status === 401) {
    Cookies.remove("accessToken");
  }
  throw error;
};

/**
 * Fetch paginated and filtered list of scheduled events
 */
export const getActiveEvents = async (token, params) => {
  try {
    const response = await axios.get(`${BASE_URL}/active-events`, {
      headers: { Authorization: `Bearer ${token}` },
      params,
    });
    return response.data;
  } catch (error) {
    handleAuthError(error);
  }
};

/**
 * Create or update a scheduled event session
 */
export const saveActiveEvent = async (
  token,
  id,
  data,
  successMessage = "Saved successfully",
) => {
  try {
    const response = id
      ? await axios.put(`${BASE_URL}/active-events/${id}`, data, {
          headers: { Authorization: `Bearer ${token}` },
        })
      : await axios.post(`${BASE_URL}/active-events`, data, {
          headers: { Authorization: `Bearer ${token}` },
        });

    if (response.data) {
      onSuccess(successMessage);
    }
    return response.data;
  } catch (error) {
    handleAuthError(error);
  }
};

/**
 * Delete a scheduled event session
 */
export const deleteActiveEvent = async (
  token,
  id,
  successMessage = "Deleted successfully",
) => {
  try {
    const response = await axios.delete(`${BASE_URL}/active-events/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (response.data) {
      onSuccess(successMessage);
    }
    return response.data;
  } catch (error) {
    handleAuthError(error);
  }
};

/**
 * Fetch a single scheduled event by ID
 */
export const getActiveEventById = async (token, id) => {
  try {
    const response = await axios.get(`${BASE_URL}/active-events/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.data;
  } catch (error) {
    handleAuthError(error);
  }
};
