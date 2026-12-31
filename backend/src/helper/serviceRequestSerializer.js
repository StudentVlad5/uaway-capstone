const ACTIVE_ASSIGNMENT_STATUSES = new Set([
  "accepted",
  "in_progress",
  "completed",
]);

function extractId(entity) {
  if (!entity) return null;
  if (typeof entity === "object" && entity._id) return String(entity._id);
  return String(entity);
}

/**
 * Determine whether the specialist (set of owned specialist IDs) is allowed
 * to view client contact details and full address.
 */
export function canSpecialistViewContacts(request, specialistIdStrings) {
  const assignedId = extractId(request?.assignedSpecialist);
  return Boolean(
    assignedId &&
    specialistIdStrings.has(assignedId) &&
    ACTIVE_ASSIGNMENT_STATUSES.has(request.status),
  );
}

/**
 * Explicit allow-list DTO for specialist-facing endpoints
 * (getIncomingServiceRequests & getMyServiceRequestsService).
 */
export function toSpecialistRequestDTO(request, specialistIdStrings) {
  const canViewContacts = canSpecialistViewContacts(
    request,
    specialistIdStrings,
  );

  const currentOfferId = extractId(request.currentOfferSpecialist);
  const isPendingForMe =
    request.status === "searching" &&
    Boolean(currentOfferId && specialistIdStrings.has(currentOfferId));

  const myAttempts = (request.dispatchHistory || []).filter((item) =>
    specialistIdStrings.has(extractId(item.specialist)),
  );
  const lastAttempt = myAttempts[myAttempts.length - 1];

  let myOutcome = "declined";
  if (canViewContacts) {
    myOutcome = request.status === "completed" ? "completed" : "accepted";
  } else if (isPendingForMe) {
    myOutcome = "pending";
  } else if (lastAttempt?.outcome) {
    myOutcome = lastAttempt.outcome;
  }

  return {
    _id: request._id,
    requestCode: request.requestCode,
    title: request.title,
    description: request.description,
    category: request.category,
    status: request.status,
    dispatchStatus: deriveDispatchStatus(request),
    urgency: request.urgency,
    scheduledDate: request.scheduledDate ?? null,
    currency: request.currency,
    city: request.location?.city ?? null,
    estimatedBudget: request.estimatedBudget,
    agreedPrice: request.agreedPrice,
    assignedSpecialist: request.assignedSpecialist,
    currentOfferSpecialist: request.currentOfferSpecialist,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
    myOutcome,
    myAttemptMeta: lastAttempt
      ? {
          offeredAt: lastAttempt.offeredAt,
          respondedAt: lastAttempt.respondedAt,
          expiresAt: lastAttempt.expiresAt,
          distanceKm: lastAttempt.distanceKm,
          declineReasonCode: lastAttempt.declineReasonCode,
        }
      : null,
    client: canViewContacts
      ? request.client
      : request.client
        ? { firstName: request.client.firstName || "Client" }
        : null,
    ...(canViewContacts && {
      clientContact: request.clientContact,
      location: request.location,
    }),
  };
}

/**
 * Single entry point for serializing ServiceRequest responses.
 * Admins receive the full document; specialists receive the allow-list DTO.
 */
export function serializeRequestForUser(request, user, specialistIds = []) {
  const data = request?.toObject ? request.toObject() : request;
  if (user?.role === "admin") {
    return data;
  }
  const idSet =
    specialistIds instanceof Set
      ? specialistIds
      : new Set(specialistIds.map((id) => String(id)));
  return toSpecialistRequestDTO(data, idSet);
}

/**
 * Derives a unified DispatchStatus contract for frontend DTOs:
 * "PENDING" | "DISPATCHED" | "PENDING_RETRY" | "NO_MATCH" | "FAILED" | "CANCELLED"
 */
export function deriveDispatchStatus(request) {
  if (!request) return "PENDING";

  if (request.status === "cancelled") {
    return "CANCELLED";
  }

  if (request.status === "no_masters") {
    return "NO_MATCH";
  }

  if (["accepted", "in_progress", "completed"].includes(request.status)) {
    return "DISPATCHED";
  }

  if (request.status === "searching" && request.dispatchStatus === "FAILED") {
    return "FAILED";
  }

  // status === "searching"
  const pendingAttempt = [...(request.dispatchHistory || [])]
    .reverse()
    .find((item) => item.outcome === "pending");

  if (!pendingAttempt) {
    return "PENDING_RETRY";
  }

  const emailStatus = pendingAttempt.delivery?.emailStatus;
  if (emailStatus === "sent" || emailStatus === "skipped") {
    return "DISPATCHED";
  }
  if (emailStatus === "failed") {
    return "PENDING_RETRY";
  }

  return "PENDING";
}
