import { BASE_URL } from "../CONST";

async function handleResponse(res, fallbackMessage) {
  if (!res.ok) {
    const errData = await res.json().catch(() => null);
    const serverMessage = errData?.message || errData?.error;
    throw new Error(serverMessage || `${fallbackMessage} (HTTP ${res.status})`);
  }
  return res.json();
}

function buildQuery(params = {}) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      query.append(key, String(value));
    }
  });

  const str = query.toString();
  return str ? `?${str}` : "";
}

/* ===================== SPECIALISTS ===================== */
export async function getPublicSpecialists(params = {}) {
  const res = await fetch(
    `${BASE_URL}/public/specialists${buildQuery(params)}`,
  );
  return handleResponse(res, "Failed to fetch specialists");
}

export async function getPublicSpecialistsWithLimits(count) {
  const res = await fetch(
    `${BASE_URL}/public/specialists${buildQuery({ limit: count })}`,
  );
  return handleResponse(res, "Failed to fetch specialists");
}

export async function getPublicSpecialistById(id) {
  const res = await fetch(
    `${BASE_URL}/public/specialists/${encodeURIComponent(id)}`,
  );
  return handleResponse(res, "Failed to fetch specialist");
}

/* ===================== PRODUCTS ===================== */
export async function getPublicProductssWithLimits(params = {}) {
  const res = await fetch(
    `${BASE_URL}/public/products_with_limits${buildQuery(params)}`,
  );
  return handleResponse(res, "Failed to fetch products");
}

export async function getPublicProductsById(id) {
  const res = await fetch(
    `${BASE_URL}/public/products/${encodeURIComponent(id)}`,
  );
  return handleResponse(res, "Failed to fetch product");
}

/* ===================== SERVICES ===================== */
export async function getPublicServicesWithLimits(count) {
  const res = await fetch(
    `${BASE_URL}/public/services${buildQuery({ limit: count })}`,
  );
  return handleResponse(res, "Failed to fetch services");
}

/* ===================== ACTIVE EVENTS ===================== */
export async function getPublicActiveEvents(page, limit, filter) {
  const res = await fetch(
    `${BASE_URL}/public/active-events${buildQuery({ page, limit, filter })}`,
  );
  return handleResponse(res, "Failed to fetch active events");
}

export async function getPublicActiveEventsById(id) {
  const res = await fetch(
    `${BASE_URL}/public/active-events/${encodeURIComponent(id)}`,
  );
  return handleResponse(res, "Failed to fetch active event");
}

/* ===================== ORDERS ===================== */
export async function creatPublicOrder(orderData) {
  const res = await fetch(`${BASE_URL}/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(orderData),
  });
  return handleResponse(res, "Failed to create order");
}

/* ===================== TESTIMONIALS ===================== */
export async function getPubliTestimonials() {
  const res = await fetch(`${BASE_URL}/public/testimonials`);
  return handleResponse(res, "Failed to fetch testimonials");
}

/* ===================== CATEGORIES ===================== */
export async function getPublickServiceCategories() {
  const res = await fetch(`${BASE_URL}/public/service-categories`);
  return handleResponse(res, "Failed to fetch service categories");
}

export async function getPublicProductsCategories() {
  const res = await fetch(`${BASE_URL}/public/product-categories`);
  return handleResponse(res, "Failed to fetch product categories");
}
