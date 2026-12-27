import axios, { AxiosRequestConfig } from "axios";
import { onSuccess } from "@/lib/Messages/NotifyMessages";
import { BASE_URL } from "../CONST";
import api from "./axios";
import { IProduct, IProductsResponse } from "@/helper/types/product";
import { INews } from "@/helper/types/news";

interface ApiErrorPayload {
  message?: string;
  error?: string;
}

interface ProductRef {
  _id?: string;
}

export type ProductsListResponse = IProductsResponse & {
  items?: IProduct[];
  total?: number;
};

export type PublicNewsResponse = {
  news?: INews[];
  totalNews?: number;
};

/**
 * Builds auth header config if a token is explicitly provided.
 * Falls back to the cookie token via the axios request interceptor.
 */
const getAuthConfig = (token?: string | null): AxiosRequestConfig =>
  token ? { headers: { Authorization: `Bearer ${token}` } } : {};

/**
 * Extracts a readable error message from an Axios error response.
 */
const extractErrorMessage = (
  error: unknown,
  fallbackMessage: string,
): string => {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    const status = error.response?.status;
    const serverMessage =
      error.response?.data?.message || error.response?.data?.error;

    if (serverMessage) return serverMessage;
    return status ? `${fallbackMessage} (HTTP ${status})` : fallbackMessage;
  }

  return fallbackMessage;
};

/* ===================== PRODUCTS (CLIENT / AXIOS) ===================== */

export const SaveDataProduct = async <T = IProduct>(
  token: string | undefined | null,
  product: ProductRef | null | undefined,
  formData: FormData,
  successMessage = "Saved successfully",
  errorMessage?: string,
): Promise<T> => {
  const isUpdate = Boolean(product?._id);
  const url = isUpdate
    ? `/products/${encodeURIComponent(String(product!._id))}`
    : "/products";
  const fallbackError =
    errorMessage ||
    (isUpdate ? "Failed to update product." : "Failed to create product.");

  try {
    // Let axios set multipart/form-data boundary automatically for FormData
    const config = getAuthConfig(token);
    const { data } = isUpdate
      ? await api.put<T>(url, formData, config)
      : await api.post<T>(url, formData, config);

    if (data) onSuccess(successMessage);
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, fallbackError));
  }
};

export const getProducts = async <T = ProductsListResponse>(
  token?: string | null,
  page = 1,
  search = "",
  category = "",
  status = "",
  address = "",
  limit = 10,
  errorMessage = "Failed to fetch products.",
): Promise<T> => {
  try {
    const { data } = await api.get<T>("/products", {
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

export const DeleteDataProduct = async <T = Record<string, unknown>>(
  token: string | undefined | null,
  id: string,
  successMessage = "Deleted successfully",
  errorMessage = "Failed to delete product.",
): Promise<T> => {
  try {
    const { data } = await api.delete<T>(
      `/products/${encodeURIComponent(id)}`,
      getAuthConfig(token),
    );
    if (data) onSuccess(successMessage);
    return (data ?? {}) as T;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
};

/* ===================== PUBLIC NEWS ===================== */

// Kept on native fetch to preserve Next.js ISR caching (next.revalidate)
export async function getPublicNews<T = PublicNewsResponse>(
  page = 1,
  limit = 10,
): Promise<T> {
  try {
    const res = await fetch(`${BASE_URL}/news?page=${page}&limit=${limit}`, {
      next: { revalidate: 86400 },
    });

    if (!res.ok) {
      throw new Error("Failed to fetch news");
    }

    return (await res.json()) as T;
  } catch (error) {
    console.error("Error in getPublicNews:", error);
    return { news: [], totalNews: 0 } as T;
  }
}

export async function getPublicNewsBySlug<T = INews>(
  slug: string,
): Promise<T | null> {
  try {
    const { data } = await api.get<T>(`/news/${encodeURIComponent(slug)}`);
    return data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return null;
    }
    console.error("Failed to fetch news by slug:", error);
    return null;
  }
}
