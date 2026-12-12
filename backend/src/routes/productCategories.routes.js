import express from "express";
import {
  getAllProductCategories,
  getProductCategoriesById,
  addProductCategory,
  updateProductCategoryById,
  deleteProductCategoryById,
} from "../controllers/productsCategory.controller.js";
import { requireRole, verifyToken } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.get(
  "/",
  verifyToken,
  requireRole(["seller", "admin"]),
  getAllProductCategories,
);

router.get(
  "/:id",
  verifyToken,
  requireRole(["seller", "admin"]),
  getProductCategoriesById,
);

router.post(
  "/",
  verifyToken,
  requireRole(["seller", "admin"]),
  addProductCategory,
);

router.put(
  "/:id",
  verifyToken,
  requireRole(["seller", "admin"]),
  updateProductCategoryById,
);

router.delete(
  "/:id",
  verifyToken,
  requireRole(["seller", "admin"]),
  deleteProductCategoryById,
);

export default router;
