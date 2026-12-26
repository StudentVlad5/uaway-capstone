import express from "express";
import {
  getAllOrders,
  getOrderById,
  createOrder,
  updateOrder,
  deleteOrder,
} from "../controllers/orders.controller.js";
import {
  getOrganizerTicketOrders,
  getAllTicketOrdersAdmin,
  updateTicketOrderStatus,
  updateTicketOrderDetails,
} from "../controllers/ticketOrderCabinet.controller.js";
import { requireRole, verifyToken } from "../middlewares/auth.middleware.js";
import { requireSpecialist } from "../middlewares/requireSpecialist.middleware.js";

const router = express.Router();

// Публічні / загальні маршрути
router.get("/", verifyToken, requireRole(["admin"]), getAllOrders);
router.post("/", createOrder);

// Cabinet endpoints

router.get(
  "/organizer",
  verifyToken,
  requireRole(["seller", "admin"]),
  requireSpecialist,
  getOrganizerTicketOrders,
);
router.get(
  "/admin/all",
  verifyToken,
  requireRole(["admin"]),
  getAllTicketOrdersAdmin,
);
router.patch(
  "/:id/details",
  verifyToken,
  requireRole(["seller", "admin"]),
  requireSpecialist,
  updateTicketOrderDetails,
);

// --- Dynamic /:id endpoints ---
router.get("/:id", verifyToken, requireRole(["admin"]), getOrderById);
router.patch(
  "/:id/status",
  verifyToken,
  requireRole(["seller", "admin"]),
  requireSpecialist,
  updateTicketOrderStatus,
);
router.patch("/:id", verifyToken, requireRole(["admin"]), updateOrder);
router.delete("/:id", verifyToken, requireRole(["admin"]), deleteOrder);

export default router;
