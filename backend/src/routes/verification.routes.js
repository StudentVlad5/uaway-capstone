import express from "express";
const router = express.Router();
import { verifyEmail } from "../controllers/verification.controller.js";

router.post("/email", verifyEmail);

export default router;
