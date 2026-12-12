import express from "express";
import {
  getStats,
  incrementUsers,
  incrementSpecialists,
} from "../controllers/stats.controller.js";

const router = express.Router();

router.get("/", getStats);
router.post("/user-interest", incrementUsers);
router.post("/specialists-interest", incrementSpecialists);

export default router;
