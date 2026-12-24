import { Router } from "express";
import {
  createServiceRequest,
  quickRespondToOffer,
  respondFromCabinet,
  getMyServiceRequests,
  completeServiceRequest,
  submitServiceReview,
  updateAvailabilityStatus,
  toggleBlacklistEntry,
  getSpecialistReviews,
} from "../controllers/serviceRequest.controller.js";
import { verifyToken } from "../middlewares/auth.middleware.js";
import {
  serviceRequestCreateLimiter,
  quickRespondLimiter,
  reviewSubmitLimiter,
} from "../middlewares/rateLimit.middleware.js";

const router = Router();

// One-click Magic Link response from email (authenticated via signed offerToken)
router.post("/quick-respond", quickRespondLimiter, quickRespondToOffer);
router.get("/specialist/:specialistId/reviews", getSpecialistReviews);

// Authenticated client & specialist endpoints
router.post(
  "/",
  verifyToken,
  serviceRequestCreateLimiter,
  createServiceRequest,
);
router.get("/my", verifyToken, getMyServiceRequests);
router.patch("/:id/respond", verifyToken, respondFromCabinet);
router.patch("/:id/complete", verifyToken, completeServiceRequest);
router.post(
  "/:id/review",
  verifyToken,
  reviewSubmitLimiter,
  submitServiceReview,
);
router.patch("/specialist/availability", verifyToken, updateAvailabilityStatus);
router.post("/blacklist", verifyToken, toggleBlacklistEntry);

export default router;
