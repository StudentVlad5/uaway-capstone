import axios from "axios";
import api from "./axios";

import { ISpecialist } from "@/helper/types/specialist";
import { IProduct, IProductsResponse } from "@/helper/types/product";
import { IActiveEvent } from "@/helper/types/activeEvent";
import { IOrder } from "@/helper/types/orders";
import { ITestimonial } from "@/helper/types/testimonial";
import { ICategory } from "@/helper/types/category";
import { ServiceApi } from "@/helper/types/market";
import { PaginationProps } from "../types/pagination";

export type QueryParams = Record<string, unknown>;

interface ApiErrorPayload {
  message?: string;
  error?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

/**
 * Removes undefined, null, and empty string values from query params.
 */
function cleanParams(params: QueryParams = {}): QueryParams {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );
}

/**
 * Extracts a readable error message from an Axios error response.
 */
function extractErrorMessage(error: unknown, fallbackMessage: string): string {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    const status = error.response?.status;
    const serverMessage =
      error.response?.data?.message || error.response?.data?.error;

    if (serverMessage) return serverMessage;
    return status ? `${fallbackMessage} (HTTP ${status})` : fallbackMessage;
  }

  return fallbackMessage;
}

/**
 * Executes a GET request with optional query parameters and unified error handling.
 */
async function getPublicData<T>(
  url: string,
  fallbackMessage: string,
  params?: QueryParams,
  signal?: AbortSignal,
): Promise<T> {
  try {
    const { data } = await api.get<T>(url, {
      params: cleanParams(params),
      signal,
    });

    return data;
  } catch (error) {
    if (axios.isCancel(error)) {
      throw error;
    }

    if (
      axios.isAxiosError(error) &&
      (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT")
    ) {
      throw error;
    }

    throw new Error(extractErrorMessage(error, fallbackMessage));
  }
}

/* ===================== SPECIALISTS ===================== */
export async function getPublicSpecialists<
  T = { data: ISpecialist[]; pagination: PaginationProps },
>(
  params: QueryParams = {},
  errorMessage = "Failed to fetch specialists",
): Promise<T> {
  return getPublicData<T>("/public/specialists", errorMessage, params);
}

export async function getPublicSpecialistsWithLimits<
  T = { data: ISpecialist[]; pagination: PaginationProps },
>(count: number, errorMessage = "Failed to fetch specialists"): Promise<T> {
  return getPublicData<T>("/public/specialists", errorMessage, {
    limit: count,
  });
}

export async function getPublicSpecialistById<T = ISpecialist>(
  id: string,
  errorMessage = "Failed to fetch specialist",
): Promise<T> {
  return getPublicData<T>(
    `/public/specialists/${encodeURIComponent(id)}`,
    errorMessage,
  );
}

/* ===================== PRODUCTS ===================== */
export async function getPublicProductssWithLimits<T = IProductsResponse>(
  params: QueryParams = {},
  errorMessage = "Failed to fetch products",
): Promise<T> {
  return getPublicData<T>("/public/products_with_limits", errorMessage, params);
}

export async function getPublicProductsById<T = IProduct>(
  id: string,
  errorMessage = "Failed to fetch product",
): Promise<T> {
  return getPublicData<T>(
    `/public/products/${encodeURIComponent(id)}`,
    errorMessage,
  );
}

/* ===================== SERVICES ===================== */
export async function getPublicServicesWithLimits<
  T = ServiceApi[] | { data?: ServiceApi[] },
>(count: number, errorMessage = "Failed to fetch services"): Promise<T> {
  return getPublicData<T>("/public/services", errorMessage, { limit: count });
}

/* ===================== ACTIVE EVENTS ===================== */

export interface EventQuery {
  page?: number;
  limit?: number;
  filter?: "active" | "archived" | "all";
  from?: string;
  to?: string;
  search?: string;
  signal?: AbortSignal;
}
export async function getPublicActiveEvents(
  params: EventQuery = {},
): Promise<PaginatedResponse<IActiveEvent>> {
  const { signal, ...query } = params;

  return getPublicData(
    "/public/active-events",
    "Failed to fetch active events",
    {
      page: 1,
      limit: 100,
      filter: "active",
      ...query,
    },
    signal,
  );
}

export async function getPublicActiveEventsById<T = { data?: IActiveEvent }>(
  id: string,
  errorMessage = "Failed to fetch active event",
): Promise<T> {
  return getPublicData<T>(
    `/public/active-events/${encodeURIComponent(id)}`,
    errorMessage,
  );
}

/* ===================== ORDERS ===================== */
export async function creatPublicOrder<T = IOrder & { ok?: boolean }>(
  orderData: Record<string, unknown>,
  errorMessage = "Failed to create order",
): Promise<T> {
  try {
    const { data } = await api.post<T>("/orders", orderData);
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/* ===================== TESTIMONIALS ===================== */
export async function getPubliTestimonials<T = ITestimonial[]>(
  errorMessage = "Failed to fetch testimonials",
): Promise<T> {
  return getPublicData<T>("/public/testimonials", errorMessage);
}

/* ===================== CATEGORIES ===================== */
export async function getPublickServiceCategories<T = ICategory[]>(
  errorMessage = "Failed to fetch service categories",
): Promise<T> {
  return getPublicData<T>("/public/service-categories", errorMessage);
}

export async function getPublicProductsCategories<T = ICategory[]>(
  errorMessage = "Failed to fetch product categories",
): Promise<T> {
  return getPublicData<T>("/public/product-categories", errorMessage);
}
