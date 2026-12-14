import Cookies from "js-cookie";
import { BASE_URL } from "../CONST";
import { onSuccess } from "@/lib/Messages/NotifyMessages";

/* ===================== GET ALL ===================== */
export async function getProductCategories(token) {
  const accessToken = token || Cookies.get("accessToken");

  const res = await fetch(`${BASE_URL}/product-categories`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    throw new Error("Failed to fetch product categories");
  }

  return res.json();
}

/* ===================== CREATE / UPDATE ===================== */
export async function saveProductCategory(
  token,
  data,
  successMessage = "Saved successfully",
) {
  const isUpdate = data._id || data.id;
  const url = isUpdate
    ? `${BASE_URL}/product-categories/${isUpdate}`
    : `${BASE_URL}/product-categories`;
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
        `Failed to ${isUpdate ? "update" : "create"} product category`,
    );
  }

  const responseData = await res.json();
  if (responseData) {
    onSuccess(successMessage);
  }
  return responseData;
}

/* ===================== DELETE ===================== */
export async function deleteProductCategory(
  token,
  id,
  successMessage = "Deleted successfully",
) {
  const res = await fetch(`${BASE_URL}/product-categories/${id}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    throw new Error("Failed to delete product category");
  }

  const responseData = await res.json().catch(() => ({}));
  onSuccess(successMessage);
  return responseData;
}
