import "dotenv/config";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./config/swagger.js";

import express from "express";
import cors from "cors";
import helmet from "helmet";
import logger from "morgan";
import mongoose from "mongoose";
import { redis, bullmqConnection } from "./config/redis.js";
import authRoutes from "./routes/auth.routes.js";
import profileRouter from "./routes/profile.routes.js";
import productsRouter from "./routes/products.routes.js";
import specialistRoutes from "./routes/specialist.routes.js";
import newsRoutes from "./routes/news.routes.js";
import eventsRouter from "./routes/events.routes.js";
import activeEventsRouter from "./routes/activeEvents.routes.js";
import newsCategoriesRouter from "./routes/newsCategories.routes.js";
import serviceCategoriesRouter from "./routes/serviceCategories.routes.js";
import productCategoriesRouter from "./routes/productCategories.routes.js";
import ordersRouter from "./routes/orders.routes.js";
import testimonialsRouter from "./routes/testimonial.routes.js";
import roleRequestRouter from "./routes/roleRequest.routes.js";
import usersRouter from "./routes/users.routes.js";
import publicsRouter from "./routes/publicDetails.routes.js";
import siteMapRouter from "./routes/sitemap.routes.js";
import verificationRouter from "./routes/verification.routes.js";
import serviceRequestRoutes from "./routes/serviceRequest.routes.js";
import statsRouter from "./routes/stats.routes.js";
import eventScheduleRoutes from "./routes/eventSchedule.routes.js";

import { startModerationWorker } from "./workers/moderationWorker.js";
import { startOutboxWorker, stopOutboxWorker, waitForOutboxIdle } from "./workers/outbox.worker.js";
import { startServiceDispatchWorker } from "./queues/serviceDispatch.queue.js";

import "./helper/cron.js";

// --- MongoDB Connection (cached) ---
let cached = global.mongoose;
if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

async function connectDB() {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    if (!process.env.MONGODB_URI) {
      throw new Error("Missing required environment variable: MONGODB_URI");
    }
    cached.promise = mongoose
      .connect(process.env.MONGODB_URI)
      .then((m) => m)
      .catch((err) => {
        // Reset promise so subsequent requests can retry on transient failure
        cached.promise = null;
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

// --- Express ---
const app = express();
const status = process.env.STATUS || process.env.NODE_ENV || "development";
const isProd = status === "production";

// Trust the first reverse proxy (Nginx / AWS ALB) so req.ip reflects the real client IP
app.set("trust proxy", 1);

// Security headers
app.use(helmet({ contentSecurityPolicy: false }));

app.use(logger(isProd ? "short" : "dev"));

const corsOptions = {
  origin: [
    "http://localhost:3000",
    "https://uaway.eu",
    "https://www.uaway.eu",
    ...(process.env.NODE_ENV === "test" ? ["http://127.0.0.1:3000"] : []),
  ],
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "Idempotency-Key",
    "Cache-Control",
  ],
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.urlencoded({ extended: true }));
app.use(express.json({ limit: "1mb" }));

// --- Health Check (before DB middleware so it responds fast for Docker/AWS probes) ---
app.get("/health", async (req, res) => {
  const mongoOk = mongoose.connection.readyState === 1;
  let redisOk;

  try {
    const pong = await redis.ping();
    redisOk = pong === "PONG";
  } catch {
    redisOk = false;
  }

  const healthy = mongoOk && redisOk;
  return res.status(healthy ? 200 : 503).json({
    status: healthy ? "ok" : "degraded",
    mongo: mongoOk ? "up" : "down",
    redis: redisOk ? "up" : "down",
    uptimeSec: Math.round(process.uptime()),
  });
});

// --- Swagger / OpenAPI Docs ---
if (!isProd) {
  app.get("/api-docs.json", (req, res) => res.json(swaggerSpec));
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
}

// Ensure MongoDB connection is ready BEFORE any API route executes
app.use("/api", async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error("DB Connection Middleware Error:", error);
    res.status(500).json({
      code: "DB_CONNECTION_ERROR",
      message: "Database connection failed",
    });
  }
});

// --- API Routes ---
app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRouter);
app.use("/api/products", productsRouter);
app.use("/api/specialists", specialistRoutes);
app.use("/api/news", newsRoutes);
app.use("/api/users", usersRouter);
app.use("/api/events", eventsRouter);
app.use("/api/active-events", activeEventsRouter);
app.use("/api/event-schedules", eventScheduleRoutes);
app.use("/api/orders", ordersRouter);
app.use("/api/testimonials", testimonialsRouter);
app.use("/api/role-requests", roleRequestRouter);
app.use("/api/categories", newsCategoriesRouter);
app.use("/api/service-categories", serviceCategoriesRouter);
app.use("/api/product-categories", productCategoriesRouter);
app.use("/api/public", publicsRouter);
app.use("/api/verification", verificationRouter);
app.use("/api/service-requests", serviceRequestRoutes);
app.use("/api/stats", statsRouter);
app.use("/api", siteMapRouter);

// --- 404 Handler for unknown API routes ---
app.use("/api", (req, res) => {
  res.status(404).json({
    code: "API_ROUTE_NOT_FOUND",
    message: "API route not found",
  });
});

// --- Global Error Handler ---
app.use((err, req, res, _next) => {
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({
      code: "INVALID_JSON",
      message: "Malformed JSON payload",
    });
  }

  console.error("Unhandled error:", err);
  res.status(err?.status || 500).json({
    code: "SERVER_ERROR",
    message: isProd ? "Internal server error" : err?.message || "Server error",
  });
});

// --- Server startup & Graceful Shutdown ---
const PORT = Number(process.env.PORT) || 3030;
const shouldStartServer = process.env.VERCEL !== "1";

if (shouldStartServer) {
  const requiredEnvVars = [
    "MONGODB_URI",
    "REDIS_URL",
    "SECRET_KEY",
    "FRONTEND_URL",
  ];

  if (process.env.NODE_ENV === "production") {
    for (const key of requiredEnvVars) {
      if (!process.env[key]?.trim()) {
        throw new Error(`Missing required environment variable: ${key}`);
      }
    }
  }
  connectDB()
    .then(() => {
      let moderationWorker = null;
      let dispatchWorker = null;

      if (process.env.ENABLE_WORKER !== "false") {
        moderationWorker = startModerationWorker();
        dispatchWorker = startServiceDispatchWorker();
        startOutboxWorker();
      }

      const server = app.listen(PORT, "0.0.0.0", () => {
        console.log(
          `вњ… DB connected. рџљЂ Server running on http://localhost:${PORT}`,
        );
      });

      let isShuttingDown = false;
      const SHUTDOWN_TIMEOUT_MS = 20_000;

      const shutdown = async (signal) => {
        if (isShuttingDown) {
          console.log(`${signal} received again, shutdown already in progress...`);
          return;
        }
        isShuttingDown = true;
        console.log(`\n${signal} received. Shutting down gracefully...`);

        const forceTimer = setTimeout(() => {
          console.error("Graceful shutdown timed out. Forcing exit.");
          process.exit(1);
        }, SHUTDOWN_TIMEOUT_MS);
        if (forceTimer.unref) forceTimer.unref();

        try {
          await new Promise((resolve) => server.close(() => resolve()));

          stopOutboxWorker();

          await Promise.allSettled([
            moderationWorker?.close?.(),
            dispatchWorker?.close?.(),
            waitForOutboxIdle(),
          ]);

          await Promise.allSettled([
            typeof redis?.quit === "function" ? redis.quit() : Promise.resolve(),
            typeof bullmqConnection?.quit === "function"
              ? bullmqConnection.quit()
              : Promise.resolve(),
          ]);

          await mongoose.connection.close();
          clearTimeout(forceTimer);
          console.log("Graceful shutdown completed.");
          process.exit(0);
        } catch (err) {
          clearTimeout(forceTimer);
          console.error("Error during graceful shutdown:", err);
          process.exit(1);
        }
      };

      process.on("SIGTERM", () => shutdown("SIGTERM"));
      process.on("SIGINT", () => shutdown("SIGINT"));
    })
    .catch((err) => {
      console.error("Failed to start server:", err);
      process.exit(1);
    });
}

export default app;
