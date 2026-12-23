import Cookies from "js-cookie";
import { BASE_URL } from "../CONST";
import { onSuccess } from "@/lib/Messages/NotifyMessages";

/* ===================== GET ALL ===================== */
export async function getSpecialists(token) {
  const accessToken = token || Cookies.get("accessToken");

  const res = await fetch(`${BASE_URL}/specialists`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error("Failed to fetch specialists");
  }

  return res.json();
}

/* ===================== CREATE ===================== */
export async function createSpecialist(
  token,
  formData,
  successMessage = "Specialist created successfully",
) {
  const res = await fetch(`${BASE_URL}/specialists`, {
    method: "POST",
    headers: {
      // NOTE: Do not set Content-Type manually when sending FormData
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  if (!res.ok) throw new Error("Failed to create specialist");

  const data = await res.json();
  if (data) onSuccess(successMessage);
  return data;
}

/* ===================== UPDATE ===================== */
export async function updateSpecialist(
  token,
  id,
  formData,
  successMessage = "Specialist updated successfully",
) {
  const res = await fetch(`${BASE_URL}/specialists/${id}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  if (!res.ok) throw new Error("Failed to update specialist");

  const data = await res.json();
  if (data) onSuccess(successMessage);
  return data;
}

/* ===================== HIDE (SOFT DELETE) ===================== */
export async function hideSpecialist(
  token,
  id,
  successMessage = "Specialist status changed",
) {
  const res = await fetch(`${BASE_URL}/specialists/${id}/hide`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    throw new Error("Failed to hide specialist");
  }

  const data = await res.json();
  if (data) onSuccess(successMessage);
  return data;
}

/* ===================== DELETE ===================== */
export async function deleteSpecialist(
  token,
  id,
  successMessage = "Specialist deleted successfully",
) {
  const res = await fetch(`${BASE_URL}/specialists/${id}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    throw new Error("Failed to delete specialist");
  }

  const data = await res.json();
  if (data) onSuccess(successMessage);
  return data;
}

/* ===================== MODERATE ===================== */
export async function moderateSpecialist(
  token,
  id,
  status,
  reason = "",
  successMessage = "Specialist moderated successfully",
) {
  const accessToken = token || Cookies.get("accessToken");

  const res = await fetch(`${BASE_URL}/specialists/${id}/moderation`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      status,
      reason: reason.trim(),
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData?.message || "Failed to moderate specialist");
  }

  const data = await res.json();
  if (data) onSuccess(successMessage);
  return data;
}
