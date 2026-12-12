import express from "express";
const router = express.Router();
import {
  getAllUsers,
  updateAnyUser,
  deleteAnyUser,
  toggleFavorite,
  getFavorites,
  getFavoriteIds,
} from "../controllers/user.controller.js";
import { requireRole, verifyToken } from "../middlewares/auth.middleware.js";

router.get("/", verifyToken, requireRole(["admin"]), getAllUsers);
router.patch("/:id", verifyToken, requireRole(["admin"]), updateAnyUser);
router.delete("/:id", verifyToken, requireRole(["admin"]), deleteAnyUser);
router.post("/favorites/toggle", verifyToken, toggleFavorite);
router.get("/favorites", verifyToken, getFavorites);
router.get("/favorites-ids", verifyToken, getFavoriteIds);

export default router;
