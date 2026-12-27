/**
 * Безпечно парсить параметри пагінації з req.query.
 */
export function parsePagination(query = {}, defaultLimit = 10, maxLimit = 100) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const rawLimit = Number.parseInt(query.limit, 10) || defaultLimit;
  const limit = Math.min(maxLimit, Math.max(1, rawLimit));
  const skip = (page - 1) * limit;

  return { page, limit, skip };
}

/**
 * Екранує спецсимволи RegExp, щоб уникнути ReDoS або зламаного пошуку.
 */
export function escapeRegex(value = "") {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Повертає безпечний case-insensitive RegExp або помилку, якщо рядок задовгий.
 */
export function buildSafeSearchRegex(rawSearch, maxLength = 80) {
  if (typeof rawSearch !== "string") {
    return { regex: null, error: null };
  }

  const trimmed = rawSearch.trim();
  if (!trimmed) {
    return { regex: null, error: null };
  }

  if (trimmed.length > maxLength) {
    return {
      regex: null,
      error: `Search query must not exceed ${maxLength} characters`,
    };
  }

  return {
    regex: new RegExp(escapeRegex(trimmed), "i"),
    error: null,
  };
}
