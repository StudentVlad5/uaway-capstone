import { onSuccess } from "@/lib/Messages/NotifyMessages";
import { BASE_URL } from "../CONST";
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

/* ===================== PRODUCTS (CLIENT / AXIOS) ===================== */

export const SaveDataProduct = async (
  token,
  product,
  formData,
  successMessage = "Saved successfully",
  errorMessage,
) => {
  const isUpdate = Boolean(product?._id);
  const url = isUpdate
    ? `/products/${encodeURIComponent(product._id)}`
    : "/products";
  const fallbackError =
    errorMessage ||
    (isUpdate ? "Failed to update product." : "Failed to create product.");

  try {
    // Let axios set multipart/form-data boundary automatically for FormData
    const config = getAuthConfig(token);
    const { data } = isUpdate
      ? await api.put(url, formData, config)
      : await api.post(url, formData, config);

    if (data) onSuccess(successMessage);
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, fallbackError));
  }
};

export const getProducts = async (
  token,
  page = 1,
  search = "",
  category = "",
  status = "",
  address = "",
  limit = 10,
  errorMessage = "Failed to fetch products.",
) => {
  try {
    const { data } = await api.get("/products", {
      ...getAuthConfig(token),
      params: {
        page: page ?? 1,
        limit: limit ?? 10,
        search: search ?? "",
        category: category ?? "",
        status: status ?? "",
        address: address ?? "",
      },
    });
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

export const DeleteDataProduct = async (
  token,
  id,
  successMessage = "Deleted successfully",
  errorMessage = "Failed to delete product.",
) => {
  try {
    const { data } = await api.delete(
      `/products/${encodeURIComponent(id)}`,
      getAuthConfig(token),
    );
    if (data) onSuccess(successMessage);
    return data ?? {};
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

/* ===================== PUBLIC NEWS ===================== */

// Kept on native fetch to preserve Next.js ISR caching (next.revalidate)
export async function getPublicNews(page = 1, limit = 10) {
  try {
    const res = await fetch(`${BASE_URL}/news?page=${page}&limit=${limit}`, {
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      throw new Error("Failed to fetch news");
    }

    return await res.json();
  } catch (error) {
    console.error("Error in getPublicNews:", error);
    return [];
  }
}

export async function getPublicNewsBySlug(slug) {
  try {
    const { data } = await api.get(`/news/${encodeURIComponent(slug)}`);
    return data;
  } catch (error) {
    if (error?.response?.status === 404) return null;
    console.error("Failed to fetch news by slug:", error);
    return null;
  }
}
