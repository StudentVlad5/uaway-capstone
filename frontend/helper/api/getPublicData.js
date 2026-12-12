import { BASE_URL } from "../CONST";

/* ===================== GET ALL ===================== */
export async function getPublicSpecialists(params) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value) query.append(key, value.toString());
  });

  const res = await fetch(`${BASE_URL}/public/specialists?${query.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch specialists");
  return res.json();
}
/* ===================== GET ALL ===================== */
export async function getPublicSpecialistsWithLimits(count) {
  const res = await fetch(`${BASE_URL}/public/specialists?limit=${count}`);
  if (!res.ok) {
    throw new Error("Failed to fetch specialists");
  }
  return res.json();
}

/* ===================== GET BY ID ===================== */
export async function getPublicSpecialistById(id) {
  const res = await fetch(`${BASE_URL}/public/specialists/${id}`);
  if (!res.ok) {
    throw new Error("Failed to fetch specialists");
  }
  return res.json();
}
/* ===================== GET ALL ===================== */
export async function getPublicProductssWithLimits(params) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value) query.append(key, value.toString());
  });
  const res = await fetch(
    `${BASE_URL}/public/products_with_limits?${query.toString()}`,
  );
  if (!res.ok) {
    throw new Error("Failed to fetch products");
  }
  return res.json();
}
export async function getPublicProductsById(id) {
  const res = await fetch(`${BASE_URL}/public/products/${id}`);
  if (!res.ok) {
    throw new Error("Failed to fetch specialists");
  }
  return res.json();
}
/* ===================== GET ALL ===================== */
export async function getPublicServicesWithLimits(count) {
  const res = await fetch(`${BASE_URL}/public/services?limit=${count}`);
  if (!res.ok) {
    throw new Error("Failed to fetch specialists");
  }
  return res.json();
}

export async function getPublicActiveEvents(page, limit, filter) {
  const res = await fetch(
    `${BASE_URL}/public/active-events?page=${page}&limit=${limit}&filter=${filter}`,
  );
  if (!res.ok) {
    throw new Error("Failed to fetch active events");
  }
  return res.json();
}

export async function getPublicActiveEventsById(id) {
  const res = await fetch(`${BASE_URL}/public/active-events/${id}`);
  if (!res.ok) {
    throw new Error("Failed to fetch active event");
  }
  return res.json();
}

export async function creatPublicOrder(orderData) {
  const res = await fetch(`${BASE_URL}/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(orderData),
  });
  if (!res.ok) {
    throw new Error("Failed to fetch active event");
  }
  return res.json();
}

export async function getPubliTestimonials() {
  const res = await fetch(`${BASE_URL}/public/testimonials`);
  if (!res.ok) {
    throw new Error("Failed to fetch testimonials");
  }
  return res.json();
}

export async function getPublickServiceCategories() {
  const res = await fetch(`${BASE_URL}/public/service-categories`);

  if (!res.ok) {
    throw new Error("Failed to fetch categories");
  }

  return res.json();
}

export async function getPublicProductsCategories() {
  const res = await fetch(`${BASE_URL}/public/product-categories`);

  if (!res.ok) {
    throw new Error("Failed to fetch categories");
  }

  return res.json();
}
