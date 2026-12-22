import { Router } from "express";
import {
  getEventSchedules,
  createEventSchedule,
  updateEventSchedule,
  deleteEventSchedule,
} from "../controllers/eventSchedule.controller.js";
import { requireRole, verifyToken } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(verifyToken, requireRole(["seller", "admin"]));

router.get("/", getEventSchedules);
router.post("/", createEventSchedule);
router.patch("/:id", updateEventSchedule);
router.delete("/:id", deleteEventSchedule);

export default router;
