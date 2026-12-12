import express from "express";
import {
  createRequest,
  getRoleRequests,
  updateRoleRequestStatus,
  deleteRoleRequest,
} from "../controllers/roleRequest.controller.js";
import { requireRole, verifyToken } from "../middlewares/auth.middleware.js";

const router = express.Router();

// Маршрути для адміна
router.get("/", verifyToken, requireRole(["admin"]), getRoleRequests);
router.patch(
  "/:id",
  verifyToken,
  requireRole(["admin"]),
  updateRoleRequestStatus
);
router.delete("/:id", verifyToken, requireRole(["admin"]), deleteRoleRequest);

// Маршрут для звичайного користувача
router.post("/", verifyToken, createRequest);

export default router;
