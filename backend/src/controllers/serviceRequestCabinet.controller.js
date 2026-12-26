import { sendServiceRequestStatusEmail } from "../helper/email_notifications.js";
import ServiceRequest from "../models/serviceRequest.model.js";
import Specialist from "../models/specialist.model.js";
import crypto from "crypto";

/**
 * GET /api/service-requests/incoming
 * Для seller: all his oreders
 */
export const getIncomingServiceRequests = async (req, res, next) => {
  try {
    const { status, search, page = 1, limit = 20 } = req.query;
    const specialistIds = req.specialistIds || [];

    const filter = {
      $or: [
        { assignedSpecialist: { $in: specialistIds } },
        { currentOfferSpecialist: { $in: specialistIds } },
        { "dispatchHistory.specialist": { $in: specialistIds } },
      ],
    };

    if (status && status !== "all") {
      filter.status = status;
    }

    if (search) {
      const rx = new RegExp(search.trim(), "i");
      filter.$and = [
        {
          $or: [
            { requestCode: rx },
            { title: rx },
            { "location.city": rx },
            { "clientContact.name": rx },
          ],
        },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [items, total, pendingCount] = await Promise.all([
      ServiceRequest.find(filter)
        .populate("assignedSpecialist", "specialistCode name")
        .populate("currentOfferSpecialist", "specialistCode name")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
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

    res.json({
      items,
      total,
      pendingCount,
      page: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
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
    const {
      status,
      specialistId,
      category,
      search,
      page = 1,
      limit = 20,
    } = req.query;

    const filter = {};
    if (status && status !== "all") filter.status = status;
    if (category) filter.category = category;
    if (specialistId) {
      filter.$or = [
        { assignedSpecialist: specialistId },
        { currentOfferSpecialist: specialistId },
      ];
    }

    if (search) {
      const rx = new RegExp(search.trim(), "i");
      filter.$or = [
        { requestCode: rx },
        { title: rx },
        { "location.city": rx },
        { "clientContact.name": rx },
        { "clientContact.phone": rx },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [items, total] = await Promise.all([
      ServiceRequest.find(filter)
        .populate("client", "name email")
        .populate("assignedSpecialist", "specialistCode name email phone")
        .populate("currentOfferSpecialist", "specialistCode name email phone")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      ServiceRequest.countDocuments(filter),
    ]);

    res.json({
      items,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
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

    const allowedStatuses = [
      "searching",
      "accepted",
      "in_progress",
      "completed",
      "cancelled",
      "no_masters",
      "disputed",
    ];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const request = await ServiceRequest.findById(id);
    if (!request) {
      return res.status(404).json({ message: "Service request not found" });
    }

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

    request.status = status;

    if (typeof agreedPrice === "number" && agreedPrice >= 0) {
      request.agreedPrice = agreedPrice;
    }

    if (status === "accepted") {
      request.acceptedAt = request.acceptedAt || new Date();
      if (!request.assignedSpecialist && request.currentOfferSpecialist) {
        request.assignedSpecialist = request.currentOfferSpecialist;
      }
    } else if (status === "in_progress") {
      request.startedAt = request.startedAt || new Date();
    } else if (status === "completed") {
      request.completedAt = new Date();
    } else if (status === "cancelled") {
      request.cancellation = {
        cancelledBy: isAdmin ? "admin" : "specialist",
        reason: reason || "",
        cancelledAt: new Date(),
      };
    }

    await request.save();
    const populated = await ServiceRequest.findById(request._id)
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
        request.notificationStatus = "sent";
        request.notificationError = undefined;
      } catch (mailErr) {
        request.notificationStatus = "failed";
        request.notificationError = mailErr?.message || "SMTP error";
      }
      await request.save();
    }
    res.json({ serviceRequest: request });
  } catch (err) {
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
    const expiresAt = new Date(now.getTime() + 60 * 60 * 1000); // 1 год

    const cloned = await ServiceRequest.create({
      client: original.client,
      dispatchMode: "direct",
      assignedSpecialist: newSpecialist._id,
      currentOfferSpecialist: newSpecialist._id,
      currentOfferExpiresAt: expiresAt,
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
      dispatchHistory: [
        {
          specialist: newSpecialist._id,
          specialistCode: newSpecialist.specialistCode,
          offeredAt: now,
          expiresAt,
          outcome: "pending",
        },
      ],
      idempotencyKey: `clone_${id}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
    });

    if (cancelOriginal && original.status !== "cancelled") {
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

    res.status(201).json({
      originalRequest: original,
      clonedRequest: cloned,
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
      const isOwner =
        myIds.includes(String(request.assignedSpecialist)) ||
        myIds.includes(String(request.currentOfferSpecialist));
      if (!isOwner) {
        return res.status(403).json({ message: "Forbidden" });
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

    if (location && typeof location === "object") {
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

    if (clientContact && typeof clientContact === "object") {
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
    res.json({ serviceRequest: request });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/service-requests/admin/specialists?search=...
 * Пошук спеціалістів для модалки клонування (по імені, коду, email або категорії)
 */
export const searchSpecialistsForClone = async (req, res, next) => {
  try {
    const search = String(req.query.search || "").trim();
    const filter = { isActive: true };

    if (search) {
      const rx = new RegExp(search, "i");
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
