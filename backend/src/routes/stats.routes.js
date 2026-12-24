import express from "express";
import {
  getStats,
  incrementUsers,
  incrementSpecialists,
} from "../controllers/stats.controller.js";
import { statsInterestLimiter } from "../middlewares/rateLimit.middleware.js";

const router = express.Router();

router.get("/", getStats);
router.post("/user-interest", statsInterestLimiter, incrementUsers);
router.post(
  "/specialists-interest",
  statsInterestLimiter,
  incrementSpecialists,
);

export default router;
