import Redis from "ioredis";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

// Primary Redis client for idempotency keys, blacklist cache, and magic-link tokens
export const redis = new Redis(REDIS_URL, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
});

// Dedicated Redis connection required by BullMQ (must have maxRetriesPerRequest: null)
export const bullmqConnection = new Redis(REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

redis.on("connect", () => {
  console.log("✅ Redis primary client connected");
});

redis.on("error", (err) => {
  console.error("❌ Redis primary client error:", err.message);
});

bullmqConnection.on("error", (err) => {
  console.error("❌ Redis BullMQ connection error:", err.message);
});
