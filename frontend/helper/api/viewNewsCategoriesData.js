import Cookies from "js-cookie";
import { BASE_URL } from "../CONST";
import { onSuccess } from "@/lib/Messages/NotifyMessages";

/* ===================== GET ALL ===================== */
export async function getCategories(token) {
  const accessToken = token || Cookies.get("accessToken");

  const res = await fetch(`${BASE_URL}/categories`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    throw new Error("Failed to fetch categories");
  }

  return res.json();
}

/* ===================== CREATE / UPDATE ===================== */
export async function saveCategory(
  token,
  data,
  successMessage = "Saved successfully",
) {
  const isUpdate = data._id || data.id;
  const url = isUpdate
    ? `${BASE_URL}/categories/${isUpdate}`
    : `${BASE_URL}/categories`;
  const method = isUpdate ? "PUT" : "POST";

  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    const errorData = await res.json().catch(() => ({}));
    throw new Error(
      errorData.message ||
        `Failed to ${isUpdate ? "update" : "create"} category`,
    );
  }

  const responseData = await res.json();
  if (responseData) {
    onSuccess(successMessage);
  }
  return responseData;
}

/* ===================== DELETE ===================== */
export async function deleteCategory(
  token,
  id,
  successMessage = "Deleted successfully",
) {
  const res = await fetch(`${BASE_URL}/categories/${id}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    throw new Error("Failed to delete category");
  }

  const responseData = await res.json().catch(() => ({}));
  onSuccess(successMessage);
  return responseData;
}
