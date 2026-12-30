import { sendServiceRequestStatusEmail } from "../helper/email_notifications.js";
import ServiceRequest from "../models/serviceRequest.model.js";
import Specialist from "../models/specialist.model.js";
import crypto from "crypto";
import {
  SERVICE_REQUEST_STATUSES,
  canTransitionServiceRequest,
  parsePagination,
  buildSafeSearchRegex,
} from "../helper/serviceRequestState.js";
import {
  toSpecialistRequestDTO,
  serializeRequestForUser,
} from "../helper/serviceRequestSerializer.js";
import {
  acceptOfferAtomically,
  handleAcceptedSideEffects,
} from "../services/serviceRequest.service.js";
import OutboxEvent from "../models/outboxEvent.model.js";
import {
  claimOutboxEvent,
  processOutboxEvent,
} from "../services/outbox.service.js";

/**
 * GET /api/service-requests/incoming
 * Для seller: all his orders
 */
export const getIncomingServiceRequests = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const { page, limit, skip } = parsePagination(req.query);
    const { regex: rx, error: searchErr } = buildSafeSearchRegex(search);
    if (searchErr) return res.status(400).json({ message: searchErr });

    const specialistIds = req.specialistIds || [];
    const specialistIdStrings = new Set(specialistIds.map((id) => String(id)));

    const andConditions = [
      {
        $or: [
          { assignedSpecialist: { $in: specialistIds } },
          { currentOfferSpecialist: { $in: specialistIds } },
          { "dispatchHistory.specialist": { $in: specialistIds } },
        ],
      },
    ];

    if (status && status !== "all") {
      if (!SERVICE_REQUEST_STATUSES.includes(status)) {
        return res.status(400).json({ message: "Invalid status filter" });
      }
      andConditions.push({ status });
    }

    if (rx) {
      andConditions.push({
        $or: [
          { requestCode: rx },
          { title: rx },
          { "location.city": rx },
          // Only allow searching by client name when already assigned to this specialist
          {
            assignedSpecialist: { $in: specialistIds },
            status: { $in: ["accepted", "in_progress", "completed"] },
            "clientContact.name": rx,
          },
        ],
      });
    }

    const filter = { $and: andConditions };

    const [rawItems, total, pendingCount] = await Promise.all([
      ServiceRequest.find(filter)
        .populate("assignedSpecialist", "specialistCode name")
        .populate("currentOfferSpecialist", "specialistCode name")
        .populate("client", "firstName lastName avatarUrl")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ServiceRequest.countDocuments(filter),
      ServiceRequest.countDocuments({
        status: "searching",
        $or: [
          { assignedSpecialist: { $in: specialistIds } },
          { currentOfferSpecialist: { $in: specialistIds } },
        ],
      }),
    ]);

    const items = rawItems.map((doc) =>
      toSpecialistRequestDTO(doc, specialistIdStrings),
    );

    res.json({
      items,
      total,
      pendingCount,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/service-requests/admin/all
 * Для admin: all sellers orders
 */
export const getAllServiceRequestsAdmin = async (req, res, next) => {
  try {
    const { status, specialistId, category, search } = req.query;
    const { page, limit, skip } = parsePagination(req.query);
    const { regex: rx, error: searchErr } = buildSafeSearchRegex(search);
    if (searchErr) return res.status(400).json({ message: searchErr });

    const andConditions = [];

    if (status && status !== "all") {
      if (!SERVICE_REQUEST_STATUSES.includes(status)) {
        return res.status(400).json({ message: "Invalid status filter" });
      }
      andConditions.push({ status });
    }
    if (category) andConditions.push({ category });
    if (specialistId) {
      andConditions.push({
        $or: [
          { assignedSpecialist: specialistId },
          { currentOfferSpecialist: specialistId },
        ],
      });
    }

    if (rx) {
      andConditions.push({
        $or: [
          { requestCode: rx },
          { title: rx },
          { "location.city": rx },
          { "clientContact.name": rx },
          { "clientContact.phone": rx },
        ],
      });
    }

    const filter = andConditions.length > 0 ? { $and: andConditions } : {};

    const [items, total] = await Promise.all([
      ServiceRequest.find(filter)
        .populate("client", "name email")
        .populate("assignedSpecialist", "specialistCode name email phone")
        .populate("currentOfferSpecialist", "specialistCode name email phone")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ServiceRequest.countDocuments(filter),
    ]);

    res.json({
      items,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/service-requests/:id/status
 * Для seller (тільки свої) та admin (будь-які)
 */
export const updateServiceRequestStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, reason, agreedPrice } = req.body;

    if (!SERVICE_REQUEST_STATUSES.includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const request = await ServiceRequest.findById(id);
    if (!request) {
      return res.status(404).json({ message: "Service request not found" });
    }

    // 1. Окремий рівень: перевірка прав (ownership / role)
    const isAdmin = req.user.role === "admin";
    if (!isAdmin) {
      const myIds = (req.specialistIds || []).map(String);
      const isOwner =
        myIds.includes(String(request.assignedSpecialist)) ||
        myIds.includes(String(request.currentOfferSpecialist));
      if (!isOwner) {
        return res.status(403).json({ message: "Forbidden" });
      }
    }

    // 2. Ідемпотентний повтор із тим самим статусом — не шлемо лист повторно
    if (request.status === status) {
      return res.json({
        serviceRequest: serializeRequestForUser(
          request,
          req.user,
          req.specialistIds,
        ),
      });
    }

    // 3. Окремий рівень: State Machine (перевірка допустимості переходу)
    if (!canTransitionServiceRequest(request.status, status)) {
      return res.status(409).json({
        code: "INVALID_STATUS_TRANSITION",
        message: `Cannot change status from ${request.status} to ${status}`,
      });
    }
    // 3b. Централізоване прийняття пропозиції для спеціаліста
    if (!isAdmin && status === "accepted" && request.status === "searching") {
      const specialist = await Specialist.findById(
        request.currentOfferSpecialist,
      );
      const myIds = (req.specialistIds || []).map(String);

      if (!specialist || !myIds.includes(String(specialist._id))) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const attempt = [...(request.dispatchHistory || [])]
        .reverse()
        .find(
          (item) =>
            String(item.specialist) === String(specialist._id) &&
            item.outcome === "pending",
        );

      if (!attempt) {
        return res.status(409).json({
          code: "NO_PENDING_OFFER",
          message: "No pending offer found",
        });
      }

      const { updated, now } = await acceptOfferAtomically({
        requestId: request._id,
        specialist,
        attempt,
        offerTokenJti: attempt.offerTokenJti,
        responseChannel: "web_cabinet",
      });

      if (typeof agreedPrice === "number" && agreedPrice >= 0) {
        updated.agreedPrice = agreedPrice;
        await updated.save();
      }

      await handleAcceptedSideEffects({
        updatedRequest: updated,
        attempt,
        specialist,
        offerTokenJti: attempt.offerTokenJti,
        acceptedAt: now,
      });

      return res.json({
        serviceRequest: serializeRequestForUser(
          updated,
          req.user,
          req.specialistIds,
        ),
      });
    }
    const previousStatus = request.status;
    const updateSet = { status };

    if (typeof agreedPrice === "number" && agreedPrice >= 0) {
      updateSet.agreedPrice = agreedPrice;
    }

    if (status === "accepted") {
      updateSet.acceptedAt = request.acceptedAt || new Date();
      if (!request.assignedSpecialist && request.currentOfferSpecialist) {
        updateSet.assignedSpecialist = request.currentOfferSpecialist;
      }
    } else if (status === "in_progress") {
      updateSet.startedAt = request.startedAt || new Date();
    } else if (status === "completed") {
      updateSet.completedAt = new Date();
    } else if (status === "cancelled") {
      updateSet.cancellation = {
        cancelledBy: isAdmin ? "admin" : "specialist",
        reason: reason || "",
        cancelledAt: new Date(),
      };
    }

    // 4. Атомарне умовне оновлення, щоб паралельні запити не перезаписали статус
    const updated = await ServiceRequest.findOneAndUpdate(
      { _id: id, status: previousStatus },
      { $set: updateSet },
      { new: true, runValidators: true },
    );

    if (!updated) {
      return res.status(409).json({
        code: "CONCURRENT_MODIFICATION",
        message: "Order status was already changed",
      });
    }

    const populated = await ServiceRequest.findById(updated._id)
      .populate("client", "email name")
      .lean();

    const clientEmail = populated?.client?.email;
    if (clientEmail) {
      try {
        await sendServiceRequestStatusEmail(clientEmail, {
          requestCode: populated.requestCode,
          title: populated.title,
          status,
          reason,
          agreedPrice: populated.agreedPrice,
        });
        updated.notificationStatus = "sent";
        updated.notificationError = undefined;
      } catch (mailErr) {
        updated.notificationStatus = "failed";
        updated.notificationError = mailErr?.message || "SMTP error";
      }
      await updated.save();
    }

    res.json({
      serviceRequest: serializeRequestForUser(
        updated,
        req.user,
        req.specialistIds,
      ),
    });
  } catch (err) {
    if (err.name === "CastError") return res.sendStatus(400);
    next(err);
  }
};

/**
 * POST /api/service-requests/:id/clone
 * Для admin: створює копію ордера та призначає на іншого спеціаліста
 */
export const cloneServiceRequestToSpecialist = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { targetSpecialistId, cancelOriginal = true, reason } = req.body;

    if (!targetSpecialistId) {
      return res
        .status(400)
        .json({ message: "targetSpecialistId is required" });
    }

    const [original, newSpecialist] = await Promise.all([
      ServiceRequest.findById(id),
      Specialist.findById(targetSpecialistId).lean(),
    ]);

    if (!original) {
      return res.status(404).json({ message: "Original request not found" });
    }
    if (!newSpecialist) {
      return res.status(404).json({ message: "Target specialist not found" });
    }

    const now = new Date();

    const cloned = await ServiceRequest.create({
      client: original.client,
      dispatchMode: "direct",
      assignedSpecialist: null,
      currentOfferSpecialist: newSpecialist._id,
      currentOfferExpiresAt: null,
      category: original.category,
      title: original.title,
      description: original.description,
      attachments: original.attachments,
      clientContact: original.clientContact,
      location: original.location,
      searchRadiusKm: original.searchRadiusKm,
      urgency: original.urgency,
      scheduledDate: original.scheduledDate,
      estimatedBudget: original.estimatedBudget,
      currency: original.currency,
      calloutFeeSnapshot:
        newSpecialist.calloutFee ?? original.calloutFeeSnapshot,
      status: "searching",
      clonedFromRequest: original._id,
      dispatchHistory: [],
      idempotencyKey: `clone_${id}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
    });

    if (
      cancelOriginal &&
      canTransitionServiceRequest(original.status, "cancelled")
    ) {
      original.status = "cancelled";
      original.cancellation = {
        cancelledBy: "admin",
        reason:
          reason ||
          `Reassigned to specialist ${newSpecialist.specialistCode} (${cloned.requestCode})`,
        cancelledAt: now,
      };
      await original.save();
    }

    // Trigger standard Outbox-backed offer delivery and timer scheduling
    const outboxEvent = await OutboxEvent.create({
      type: "SERVICE_REQUEST_DISPATCH",
      payload: { requestId: String(cloned._id) },
      status: "pending",
      nextRunAt: new Date(),
    });

    const claimed = await claimOutboxEvent({ eventId: outboxEvent._id });
    if (claimed) {
      await processOutboxEvent(claimed);
    }

    const updatedClone = await ServiceRequest.findById(cloned._id);

    res.status(201).json({
      originalRequest: original,
      clonedRequest: updatedClone,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/service-requests/:id
 * Редагування деталей ордера (адреса, місто, телефон, бюджет, дата, опис).
 * Доступ: admin (будь-які ордери) або seller (тільки призначені йому).
 */
export const updateServiceRequestDetails = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      title,
      description,
      urgency,
      scheduledDate,
      estimatedBudget,
      agreedPrice,
      location,
      clientContact,
    } = req.body;

    const request = await ServiceRequest.findById(id);
    if (!request) {
      return res.status(404).json({ message: "Service request not found" });
    }

    const isAdmin = req.user.role === "admin";
    if (!isAdmin) {
      const myIds = (req.specialistIds || []).map(String);
      const isAssigned =
        Boolean(request.assignedSpecialist) &&
        myIds.includes(String(request.assignedSpecialist));
      const canEdit =
        isAssigned && ["accepted", "in_progress"].includes(request.status);

      if (!canEdit) {
        return res.status(403).json({
          code: "FORBIDDEN_NOT_ASSIGNED",
          message:
            "Only the assigned specialist (for accepted/in-progress requests) or admin can edit request details",
        });
      }
    }

    if (typeof title === "string" && title.trim().length >= 3) {
      request.title = title.trim();
    }
    if (typeof description === "string" && description.trim().length >= 10) {
      request.description = description.trim();
    }
    if (["urgent_now", "today", "scheduled"].includes(urgency)) {
      request.urgency = urgency;
    }
    if (scheduledDate !== undefined) {
      request.scheduledDate = scheduledDate ? new Date(scheduledDate) : null;
    }
    if (estimatedBudget !== undefined && Number(estimatedBudget) >= 0) {
      request.estimatedBudget = Number(estimatedBudget);
    }
    if (agreedPrice !== undefined && Number(agreedPrice) >= 0) {
      request.agreedPrice = Number(agreedPrice);
    }

    if (isAdmin && location && typeof location === "object") {
      if (typeof location.address === "string" && location.address.trim()) {
        request.location.address = location.address.trim();
      }
      if (typeof location.city === "string") {
        request.location.city = location.city.trim();
      }
      if (typeof location.postalCode === "string") {
        request.location.postalCode = location.postalCode.trim();
      }
    }

    if (isAdmin && clientContact && typeof clientContact === "object") {
      if (typeof clientContact.name === "string" && clientContact.name.trim()) {
        request.clientContact.name = clientContact.name.trim();
      }
      if (
        typeof clientContact.phone === "string" &&
        clientContact.phone.trim()
      ) {
        request.clientContact.phone = clientContact.phone.trim();
      }
      if (
        ["phone", "whatsapp", "telegram", "email"].includes(
          clientContact.preferredMessenger,
        )
      ) {
        request.clientContact.preferredMessenger =
          clientContact.preferredMessenger;
      }
    }

    await request.save();
    res.json({
      serviceRequest: serializeRequestForUser(
        request,
        req.user,
        req.specialistIds,
      ),
    });
  } catch (err) {
    if (err.name === "CastError") return res.sendStatus(400);
    next(err);
  }
};

/**
 * GET /api/service-requests/admin/specialists?search=...
 * Пошук спеціалістів для модалки клонування (по імені, коду, email або категорії)
 */
export const searchSpecialistsForClone = async (req, res, next) => {
  try {
    const { regex: rx, error: searchErr } = buildSafeSearchRegex(
      req.query.search,
    );
    if (searchErr) return res.status(400).json({ message: searchErr });

    const filter = { isActive: true };

    if (rx) {
      filter.$or = [
        { specialistCode: rx },
        { email: rx },
        { category: rx },
        { "name.uk": rx },
        { "name.en": rx },
        { "name.nl": rx },
        { "name.de": rx },
        { "name.pl": rx },
      ];
    }

    const items = await Specialist.find(filter)
      .select("_id specialistCode name category location.city email")
      .limit(15)
      .lean();

    res.json({ items });
  } catch (err) {
    next(err);
  }
};
