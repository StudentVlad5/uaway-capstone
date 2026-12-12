import express from "express";
import { getSitemapData } from "../controllers/sitemap.controller.js";

const router = express.Router();

// GET /api/public/sitemap-data
router.get("/sitemap-data", getSitemapData);

export default router;
