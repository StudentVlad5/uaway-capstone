import { onSuccess } from "@/lib/Messages/NotifyMessages";
import api from "./axios";

const getAuthConfig = (token) =>
  token ? { headers: { Authorization: `Bearer ${token}` } } : {};

const extractErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

export const getEvents = async (
  token,
  page = 1,
  limit = 10,
  search = "",
  errorMessage = "Failed to fetch events.",
) => {
  try {
    const { data } = await api.get("/events", {
      ...getAuthConfig(token),
      params: {
        page: page ?? 1,
        limit: limit ?? 10,
        search: search ?? "",
      },
    });
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

export const deleteEvent = async (
  token,
  id,
  successMessage = "Deleted successfully",
  errorMessage = "Failed to delete event.",
) => {
  try {
    const { data } = await api.delete(`/events/${id}`, getAuthConfig(token));
    onSuccess(successMessage);
    return data ?? {};
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

export const SaveEvent = async (
  token,
  event,
  formData,
  successMessage = "Saved successfully",
  errorMessage = "Failed to save event.",
) => {
  try {
    const url = event?._id ? `/events/${event._id}` : "/events";
    const config = getAuthConfig(token);

    // Let axios set multipart/form-data boundary automatically for FormData
    const { data } = event?._id
      ? await api.put(url, formData, config)
      : await api.post(url, formData, config);

    if (data) onSuccess(successMessage);
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};
