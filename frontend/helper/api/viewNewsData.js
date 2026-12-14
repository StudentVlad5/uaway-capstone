import Cookies from "js-cookie";
import { BASE_URL } from "../CONST";
import { onSuccess } from "@/lib/Messages/NotifyMessages";

/* ===================== GET ALL ===================== */
export async function getNews(token) {
  const accessToken = token || Cookies.get("accessToken");

  const res = await fetch(`${BASE_URL}/news`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    throw new Error("Failed to fetch news");
  }

  return res.json();
}

/* ===================== CREATE / UPDATE ===================== */
export async function saveNews(
  token,
  formData,
  successMessage = "Saved successfully",
) {
  // Parse JSON payload from FormData to check whether creating or updating
  const parsedData = JSON.parse(formData.get("data"));
  const isUpdate = parsedData._id || parsedData.id;

  const url = isUpdate ? `${BASE_URL}/news/${isUpdate}` : `${BASE_URL}/news`;
  const method = isUpdate ? "PUT" : "POST";

  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      // NOTE: Do not set Content-Type manually when sending FormData
    },
    body: formData,
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    const errorData = await res.json().catch(() => ({}));
    throw new Error(
      errorData.message || `Failed to ${isUpdate ? "update" : "create"} news`,
    );
  }

  const responseData = await res.json();
  if (responseData) {
    onSuccess(successMessage);
  }
  return responseData;
}

/* ===================== DELETE ===================== */
export async function deleteNews(
  token,
  id,
  successMessage = "Deleted successfully",
) {
  const res = await fetch(`${BASE_URL}/news/${id}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    throw new Error("Failed to delete news");
  }

  const data = await res.json().catch(() => ({}));
  onSuccess(successMessage);
  return data;
}
