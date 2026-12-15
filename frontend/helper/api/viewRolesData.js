import Cookies from "js-cookie";
import { BASE_URL } from "../CONST";
import { onSuccess } from "@/lib/Messages/NotifyMessages";

/* ===================== CREATE ROLE REQUEST ===================== */
export const createRoleRequests = async (
  token,
  requestedRole,
  successMessage = "Request sent successfully",
) => {
  const accessToken = token || Cookies.get("accessToken");

  const res = await fetch(`${BASE_URL}/role-requests`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ requestedRole }),
    cache: "no-store",
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || "Failed to send role request");
  }

  const data = await res.json();
  if (data && successMessage) {
    onSuccess(successMessage);
  }
  return data;
};

/* ===================== GET ALL ROLE REQUESTS ===================== */
export const getAllRoleRequests = async (token) => {
  const accessToken = token || Cookies.get("accessToken");

  const res = await fetch(`${BASE_URL}/role-requests`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || "Failed to fetch role requests");
  }

  return res.json();
};

/* ===================== UPDATE ROLE REQUEST STATUS ===================== */
export const editRoleRequests = async (
  token,
  id,
  status,
  comment = "",
  successMessage = "Request updated successfully",
) => {
  const accessToken = token || Cookies.get("accessToken");

  const res = await fetch(`${BASE_URL}/role-requests/${id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ status, adminComment: comment }),
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || "Failed to update role request");
  }

  const data = await res.json();
  if (data && successMessage) {
    onSuccess(successMessage);
  }
  return data;
};

/* ===================== DELETE ROLE REQUEST ===================== */
export const DeleteRoleRequest = async (
  token,
  id,
  successMessage = "Request deleted successfully",
) => {
  const accessToken = token || Cookies.get("accessToken");

  const res = await fetch(`${BASE_URL}/role-requests/${id}`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || "Failed to delete role request");
  }

  const data = await res.json().catch(() => ({}));
  if (successMessage) {
    onSuccess(successMessage);
  }
  return data;
};
