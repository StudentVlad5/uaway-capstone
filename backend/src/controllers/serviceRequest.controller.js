import {
  ServiceError,
  createServiceRequestService,
  quickRespondToOfferService,
  respondFromCabinetService,
  getMyServiceRequestsService,
  completeServiceRequestService,
  submitServiceReviewService,
  updateAvailabilityStatusService,
  toggleBlacklistEntryService,
  getSpecialistReviewsService,
} from "../services/serviceRequest.service.js";

function handleError(res, error, logLabel, fallbackCode, fallbackMessage) {
  if (error instanceof ServiceError) {
    return res.status(error.status).json({
      code: error.code,
      message: error.message,
      ...error.extra,
    });
  }
  console.error(`${logLabel} error:`, error);
  return res.status(500).json({
    code: fallbackCode,
    message: fallbackMessage,
  });
}

/**
 * POST /api/service-requests
 */
export async function createServiceRequest(req, res) {
  try {
    const clientId = req.user._id || req.user.id;
    const rawIdempotencyKey =
      req.headers["idempotency-key"] || req.body.idempotencyKey;

    const { status, payload } = await createServiceRequestService({
      clientId,
      body: req.body,
      rawIdempotencyKey,
    });
    return res.status(status).json(payload);
  } catch (error) {
    return handleError(
      res,
      error,
      "createServiceRequest",
      "CREATE_SERVICE_REQUEST_ERROR",
      "Failed to create service request",
    );
  }
}

/**
 * POST /api/service-requests/quick-respond
 */
export async function quickRespondToOffer(req, res) {
  try {
    const result = await quickRespondToOfferService(req.body);
    return res.status(200).json(result);
  } catch (error) {
    return handleError(
      res,
      error,
      "quickRespondToOffer",
      "QUICK_RESPOND_ERROR",
      "Failed to process quick response",
    );
  }
}

/**
 * PATCH /api/service-requests/:id/respond
 */
export async function respondFromCabinet(req, res) {
  try {
    const userId = req.user._id || req.user.id;
    const result = await respondFromCabinetService({
      userId,
      requestId: req.params.id,
      ...req.body,
    });
    return res.status(200).json(result);
  } catch (error) {
    return handleError(
      res,
      error,
      "respondFromCabinet",
      "RESPOND_ERROR",
      "Failed to respond to request",
    );
  }
}

/**
 * GET /api/service-requests/my
 */
export async function getMyServiceRequests(req, res) {
  try {
    const userId = req.user._id || req.user.id;
    const data = await getMyServiceRequestsService(userId);
    return res.status(200).json(data);
  } catch (error) {
    return handleError(
      res,
      error,
      "getMyServiceRequests",
      "FETCH_SERVICE_REQUESTS_ERROR",
      "Failed to fetch service requests",
    );
  }
}

/**
 * PATCH /api/service-requests/:id/complete
 */
export async function completeServiceRequest(req, res) {
  try {
    const userId = req.user._id || req.user.id;
    const request = await completeServiceRequestService({
      userId,
      requestId: req.params.id,
      agreedPrice: req.body.agreedPrice,
    });
    return res.status(200).json({
      code: "SERVICE_REQUEST_COMPLETED",
      message: "Service request marked as completed",
      serviceRequest: request,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "completeServiceRequest",
      "COMPLETE_REQUEST_ERROR",
      "Failed to complete request",
    );
  }
}

/**
 * POST /api/service-requests/:id/review
 */
export async function submitServiceReview(req, res) {
  try {
    const userId = req.user._id || req.user.id;
    const request = await submitServiceReviewService({
      userId,
      requestId: req.params.id,
      rating: req.body.rating,
      comment: req.body.comment,
    });
    return res.status(200).json({
      code: "REVIEW_SUBMITTED",
      message: "Review submitted and specialist Bayesian score updated",
      serviceRequest: request,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "submitServiceReview",
      "SUBMIT_REVIEW_ERROR",
      "Failed to submit review",
    );
  }
}

/**
 * PATCH /api/service-requests/specialist/availability
 */
export async function updateAvailabilityStatus(req, res) {
  try {
    const userId = req.user._id || req.user.id;
    const availability = await updateAvailabilityStatusService({
      userId,
      ...req.body,
    });
    return res.status(200).json({
      code: "AVAILABILITY_UPDATED",
      message: `Availability updated to '${req.body.status}'`,
      availability,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "updateAvailabilityStatus",
      "UPDATE_AVAILABILITY_ERROR",
      "Failed to update availability",
    );
  }
}

/**
 * POST /api/service-requests/blacklist
 */
export async function toggleBlacklistEntry(req, res) {
  try {
    const userId = req.user._id || req.user.id;
    const result = await toggleBlacklistEntryService({
      userId,
      ...req.body,
    });
    return res.status(200).json(result);
  } catch (error) {
    return handleError(
      res,
      error,
      "toggleBlacklistEntry",
      "BLACKLIST_UPDATE_ERROR",
      "Failed to update blacklist",
    );
  }
}

/**
 * GET /api/service-requests/specialist/:specialistId/reviews
 */
export async function getSpecialistReviews(req, res) {
  try {
    const reviews = await getSpecialistReviewsService(req.params.specialistId);
    return res.status(200).json({ reviews });
  } catch (error) {
    return handleError(
      res,
      error,
      "getSpecialistReviews",
      "LOAD_REVIEWS_ERROR",
      "Failed to load reviews",
    );
  }
}
