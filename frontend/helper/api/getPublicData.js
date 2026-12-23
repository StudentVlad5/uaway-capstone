import api from "./axios";

/**
 * Removes undefined, null, and empty string values from query params.
 */
function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );
}

/**
 * Extracts a readable error message from an Axios error response.
 */
function extractErrorMessage(error, fallbackMessage) {
  const status = error?.response?.status;
  const serverMessage =
    error?.response?.data?.message || error?.response?.data?.error;

  if (serverMessage) return serverMessage;
  return status ? `${fallbackMessage} (HTTP ${status})` : fallbackMessage;
}

/**
 * Executes a GET request with optional query parameters and unified error handling.
 */
async function getPublicData(url, fallbackMessage, params) {
  try {
    const config = params ? { params: cleanParams(params) } : undefined;
    const { data } = await api.get(url, config);
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, fallbackMessage));
  }
}

/* ===================== SPECIALISTS ===================== */
export async function getPublicSpecialists(
  params = {},
  errorMessage = "Failed to fetch specialists",
) {
  return getPublicData("/public/specialists", errorMessage, params);
}

export async function getPublicSpecialistsWithLimits(
  count,
  errorMessage = "Failed to fetch specialists",
) {
  return getPublicData("/public/specialists", errorMessage, { limit: count });
}

export async function getPublicSpecialistById(
  id,
  errorMessage = "Failed to fetch specialist",
) {
  return getPublicData(
    `/public/specialists/${encodeURIComponent(id)}`,
    errorMessage,
  );
}

/* ===================== PRODUCTS ===================== */
export async function getPublicProductssWithLimits(
  params = {},
  errorMessage = "Failed to fetch products",
) {
  return getPublicData("/public/products_with_limits", errorMessage, params);
}

export async function getPublicProductsById(
  id,
  errorMessage = "Failed to fetch product",
) {
  return getPublicData(
    `/public/products/${encodeURIComponent(id)}`,
    errorMessage,
  );
}

/* ===================== SERVICES ===================== */
export async function getPublicServicesWithLimits(
  count,
  errorMessage = "Failed to fetch services",
) {
  return getPublicData("/public/services", errorMessage, { limit: count });
}

/* ===================== ACTIVE EVENTS ===================== */
export async function getPublicActiveEvents(
  page,
  limit,
  filter,
  errorMessage = "Failed to fetch active events",
) {
  return getPublicData("/public/active-events", errorMessage, {
    page,
    limit,
    filter,
  });
}

export async function getPublicActiveEventsById(
  id,
  errorMessage = "Failed to fetch active event",
) {
  return getPublicData(
    `/public/active-events/${encodeURIComponent(id)}`,
    errorMessage,
  );
}

/* ===================== ORDERS ===================== */
export async function creatPublicOrder(
  orderData,
  errorMessage = "Failed to create order",
) {
  try {
    const { data } = await api.post("/orders", orderData);
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, errorMessage));
  }
}

/* ===================== TESTIMONIALS ===================== */
export async function getPubliTestimonials(
  errorMessage = "Failed to fetch testimonials",
) {
  return getPublicData("/public/testimonials", errorMessage);
}

/* ===================== CATEGORIES ===================== */
export async function getPublickServiceCategories(
  errorMessage = "Failed to fetch service categories",
) {
  return getPublicData("/public/service-categories", errorMessage);
}

export async function getPublicProductsCategories(
  errorMessage = "Failed to fetch product categories",
) {
  return getPublicData("/public/product-categories", errorMessage);
}
