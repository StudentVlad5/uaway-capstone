import { redis } from "../config/redis.js";

/**
 * Creates a Redis-backed fixed-window rate limiter middleware.
 *
 * @param {object} options
 * @param {string} options.prefix - Redis key prefix to isolate route groups
 * @param {number} options.windowSec - Time window in seconds
 * @param {number} options.max - Maximum requests allowed per IP per window
 */
export function createRateLimiter({ prefix, windowSec, max }) {
  return async (req, res, next) => {
    try {
      const forwarded = req.headers["x-forwarded-for"];
      const ip =
        (typeof forwarded === "string"
          ? forwarded.split(",")[0].trim()
          : null) ||
        req.ip ||
        req.socket?.remoteAddress ||
        "unknown";

      const key = `ratelimit:${prefix}:${ip}`;
      const current = await redis.incr(key);

      if (current === 1) {
        await redis.expire(key, windowSec);
      }

      if (current > max) {
        const ttl = await redis.ttl(key);
        return res.status(429).json({
          code: "TOO_MANY_REQUESTS",
          message: "Too many requests. Please try again later.",
          retryAfterSec: ttl > 0 ? ttl : windowSec,
        });
      }

      next();
    } catch (error) {
      // Fail open if Redis is temporarily unavailable so legitimate traffic is not blocked
      console.error("Rate limiter Redis error:", error.message);
      next();
    }
  };
}

// Preconfigured limiters for auth endpoints
export const loginLimiter = createRateLimiter({
  prefix: "auth_login",
  windowSec: 15 * 60, // 15 minutes
  max: 10, // max 10 login attempts per IP per 15 min
});

export const registerLimiter = createRateLimiter({
  prefix: "auth_register",
  windowSec: 60 * 60, // 1 hour
  max: 5, // max 5 registrations per IP per hour
});

// Preconfigured limiters for service request endpoints
export const serviceRequestCreateLimiter = createRateLimiter({
  prefix: "service_req_create",
  windowSec: 10 * 60, // 10 minutes
  max: 10, // max 10 new service requests per IP per 10 min
});

export const quickRespondLimiter = createRateLimiter({
  prefix: "service_req_quick_respond",
  windowSec: 15 * 60, // 15 minutes
  max: 20, // max 20 magic-link responses per IP per 15 min
});

export const reviewSubmitLimiter = createRateLimiter({
  prefix: "service_req_review",
  windowSec: 60 * 60, // 1 hour
  max: 15, // max 15 review submissions per IP per hour
});

// Preconfigured limiter for public interest counter endpoints
export const statsInterestLimiter = createRateLimiter({
  prefix: "stats_interest",
  windowSec: 60 * 60, // 1 hour
  max: 5, // max 5 clicks per IP per hour
});
