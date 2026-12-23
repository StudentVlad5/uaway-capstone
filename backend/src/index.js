import dotenv from "dotenv";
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
import { startModerationWorker } from "./workers/moderationWorker.js"; // ✅

import "./helper/cron.js";

dotenv.config();

// --- Express ---
const app = express();
const status = process.env.STATUS || "development";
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

app.use("/api", (req, res) => {
  console.log("!!!!! 404 Handler for API route !!!!!!");
  res.status(404).json({ messages: "API route not found" });
});

// --- MongoDB Connection ---
let cached = global.mongoose;
if (!cached) cached = global.mongoose = { conn: null, promise: null };

async function connectDB() {
  if (cached.conn) return cached.conn;
  if (!cached.promise) {
    cached.promise = mongoose
      .connect(process.env.MONGODB_URI)
      .then((mongoose) => mongoose);
  }
  cached.conn = await cached.promise;
  return cached.conn;
}

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error("DB Connection Middleware Error:", error);
    res.status(500).json({ message: "Database connection failed" });
  }
});

// 2. Для локальної розробки
if (process.env.VERCEL !== "1") {
  const PORT = process.env.PORT || 4000;
  // Ми запускаємо `connectDB` один раз при старті
  connectDB()
    .then(() => {
      startModerationWorker();
      app.listen(PORT, "0.0.0.0", () => {
        console.log(
          `✅ DB connected. 🚀 Server running on http://localhost:${PORT}`,
        );
      });
    })
    .catch((err) => {
      console.error("Failed to start local server:", err);
    });
}

export default app;
