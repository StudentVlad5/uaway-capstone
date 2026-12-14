import Cookies from "js-cookie";
import { onSuccess } from "@/lib/Messages/NotifyMessages";
import { BASE_URL } from "../CONST";

export const getEvents = async (token, page = 1, limit = 10, search = "") => {
  const params = new URLSearchParams({
    page: String(page ?? 1),
    limit: String(limit ?? 10),
    search: search ?? "",
  });

  const res = await fetch(`${BASE_URL}/events?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    throw new Error("Failed to fetch events.");
  }

  return res.json();
};

export const deleteEvent = async (
  token,
  id,
  successMessage = "Deleted successfully",
) => {
  const res = await fetch(`${BASE_URL}/events/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    throw new Error("Failed to delete event.");
  }

  const data = await res.json().catch(() => ({}));
  onSuccess(successMessage);
  return data;
};

export const SaveEvent = async (
  token,
  event,
  formData,
  successMessage = "Saved successfully",
) => {
  const res = await fetch(`${BASE_URL}/events${event ? `/${event._id}` : ""}`, {
    method: event ? "PUT" : "POST",
    body: formData,
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    throw new Error("Failed to save event.");
  }

  const data = await res.json();
  if (data) onSuccess(successMessage);
  return data;
};
