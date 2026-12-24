import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import logger from "morgan";
import mongoose from "mongoose";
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
import ordersRouter from "./routes/orders.routers.js";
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
app.use(logger(status === "development" ? "dev" : "short"));

const corsOptions = {
  origin: [
    "http://localhost:3000",
    "https://ukrainians-in-the-netherlands-front.vercel.app",
    "https://uaway.eu",
  ],
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
  allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key"],
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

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

// --- Server startup ---
const PORT = Number(process.env.PORT) || 3030;
const shouldStartServer = process.env.VERCEL !== "1";

if (shouldStartServer) {
  connectDB()
    .then(() => {
      if (process.env.ENABLE_WORKER !== "false") {
        startModerationWorker();
      }
      app.listen(PORT, "0.0.0.0", () => {
        console.log(
          `✅ DB connected. 🚀 Server running on http://localhost:${PORT}`,
        );
      });
    })
    .catch((err) => {
      console.error("Failed to start server:", err);
      process.exit(1);
    });
}

export default app;
