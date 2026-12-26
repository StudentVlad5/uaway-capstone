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
import {
  getIncomingServiceRequests,
  getAllServiceRequestsAdmin,
  updateServiceRequestStatus,
  cloneServiceRequestToSpecialist,
  updateServiceRequestDetails,
  searchSpecialistsForClone,
} from "../controllers/serviceRequestCabinet.controller.js";
import { verifyToken, requireRole } from "../middlewares/auth.middleware.js";
import { requireSpecialist } from "../middlewares/requireSpecialist.middleware.js";
import {
  serviceRequestCreateLimiter,
  quickRespondLimiter,
  reviewSubmitLimiter,
} from "../middlewares/rateLimit.middleware.js";

const router = Router();

// One-click Magic Link response from email (authenticated via signed offerToken)
router.post("/quick-respond", quickRespondLimiter, quickRespondToOffer);
router.get("/specialist/:specialistId/reviews", getSpecialistReviews);

// Authenticated client endpoints
router.post(
  "/",
  verifyToken,
  serviceRequestCreateLimiter,
  createServiceRequest,
);
router.get("/my", verifyToken, getMyServiceRequests);

// --- NEW: Cabinet endpoints (Seller / Admin) ---
router.get(
  "/incoming",
  verifyToken,
  requireRole(["seller", "admin"]),
  requireSpecialist,
  getIncomingServiceRequests,
);
router.get(
  "/admin/all",
  verifyToken,
  requireRole(["admin"]),
  getAllServiceRequestsAdmin,
);
router.patch("/specialist/availability", verifyToken, updateAvailabilityStatus);
router.post("/blacklist", verifyToken, toggleBlacklistEntry);

// --- Dynamic /:id endpoints ---
router.get(
  "/admin/specialists",
  verifyToken,
  requireRole(["admin"]),
  searchSpecialistsForClone,
);

router.post(
  "/:id/clone",
  verifyToken,
  requireRole(["admin"]),
  cloneServiceRequestToSpecialist,
);
router.patch(
  "/:id/status",
  verifyToken,
  requireRole(["seller", "admin"]),
  requireSpecialist,
  updateServiceRequestStatus,
);
router.patch("/:id/respond", verifyToken, respondFromCabinet);
router.patch("/:id/complete", verifyToken, completeServiceRequest);
router.post(
  "/:id/review",
  verifyToken,
  reviewSubmitLimiter,
  submitServiceReview,
);
router.patch(
  "/:id",
  verifyToken,
  requireRole(["seller", "admin"]),
  requireSpecialist,
  updateServiceRequestDetails,
);

export default router;
