import express from "express";
import {
  getAllServiceCategories,
  getServiceCategoriesById,
  addServiceCategory,
  updateServiceCategoryById,
  deleteServeceCategoryById,
} from "../controllers/servicesCategory.controller.js";
import { requireRole, verifyToken } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.get(
  "/",
  verifyToken,
  requireRole(["seller", "admin"]),
  getAllServiceCategories
);

router.get(
  "/:id",
  verifyToken,
  requireRole(["seller", "admin"]),
  getServiceCategoriesById
);

router.post(
  "/",
  verifyToken,
  requireRole(["seller", "admin"]),
  addServiceCategory
);

router.put(
  "/:id",
  verifyToken,
  requireRole(["seller", "admin"]),
  updateServiceCategoryById
);

router.delete(
  "/:id",
  verifyToken,
  requireRole(["seller", "admin"]),
  deleteServeceCategoryById
);

export default router;
