import express from "express";
import {
  createRequest,
  getAllRequests,
  updateRequestStatus,
  deleteRequest,
} from "../controllers/roleRequest.controller.js";
import { requireRole, verifyToken } from "../middlewares/auth.middleware.js";

const router = express.Router();

// Маршрути для адміна
router.get("/", verifyToken, requireRole(["admin"]), getAllRequests);
router.patch("/:id", verifyToken, requireRole(["admin"]), updateRequestStatus);
router.delete("/:id", verifyToken, requireRole(["admin"]), deleteRequest);

// Маршрут для звичайного користувача
router.post("/", verifyToken, createRequest);

export default router;
