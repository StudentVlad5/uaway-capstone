import { deleteFromCloudinary } from "../middlewares/uploadMiddleware.middleware.js";
import Specialist from "../models/specialist.model.js";
import parseIfString from "../helper/parseIfString.js";
import { checkBlacklist } from "../helper/moderationUtils.js";
import { sendModerationStatusEmail } from "../helper/moderationMailService.js";

const JSON_FIELDS = [
  "name",
  "specialty",
  "education",
  "description",
  "location",
  "languages",
  "companyDetails",
  "secondaryCategories",
];

const PROTECTED_FIELDS = [
  "rating",
  "reviewsCount",
  "bayesianScore",
  "performanceMetrics",
  "specialistCode",
  "author",
  "moderationStatus",
  "moderationMeta",
];

/** CREATE */
export const createSpecialist = async (req, res) => {
  if (!req.user?.id) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  JSON_FIELDS.forEach((field) => {
    if (req.body[field]) {
      req.body[field] = parseIfString(req.body[field]);
    }
  });

  if (Array.isArray(req.body.secondaryCategories) && req.body.category) {
    req.body.secondaryCategories = [
      ...new Set(req.body.secondaryCategories),
    ].filter((c) => c && c !== req.body.category);
  }

  if (req.files?.imageUrl?.[0]) {
    req.body.imageUrl = req.files.imageUrl[0].path;
  }

  if (req.files?.portfolio) {
    req.body.portfolio = req.files.portfolio.map((f) => f.path);
  }

  try {
    PROTECTED_FIELDS.forEach((field) => delete req.body[field]);

    const moderationCheck = checkBlacklist(req.body);
    const moderationStatus = moderationCheck.approved ? "approved" : "pending";
    const moderationMeta = {
      checkedBy: "blacklist",
      aiFlags: moderationCheck.flags,
      aiReason: moderationCheck.reason,
      checkedAt: new Date(),
    };

    const specialist = await Specialist.create({
      ...req.body,
      author: req.user.id,
      moderationStatus,
      moderationMeta,
    });

    res.status(201).json(specialist);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

/** UPDATE */
export const updateSpecialist = async (req, res) => {
  try {
    const specialist = req.specialist;

    const updateData = { ...req.body };
    JSON_FIELDS.forEach((field) => {
      if (updateData[field] !== undefined) {
        updateData[field] = parseIfString(updateData[field]);
      }
    });

    const effectiveCategory = updateData.category || specialist.category;
    if (Array.isArray(updateData.secondaryCategories) && effectiveCategory) {
      updateData.secondaryCategories = [
        ...new Set(updateData.secondaryCategories),
      ].filter((c) => c && c !== effectiveCategory);
    }

    if (req.files?.imageUrl?.[0]) {
      if (specialist.imageUrl) await deleteFromCloudinary(specialist.imageUrl);
      updateData.imageUrl = req.files.imageUrl[0].path;
    }

    if (req.files?.portfolio?.length) {
      if (Array.isArray(specialist.portfolio)) {
        for (const img of specialist.portfolio) {
          await deleteFromCloudinary(img);
        }
      }
      updateData.portfolio = req.files.portfolio.map((f) => f.path);
    }

    // Чистимо захищені поля саме з updateData, а не з req.body
    PROTECTED_FIELDS.forEach((field) => delete updateData[field]);

    // Use Object.assign + .save() so pre("save") hooks (GeoJSON sync, validation) execute
    Object.assign(specialist, updateData);

    // Перевіряємо вже оновлений стан документа по чорному списку
    const moderationCheck = checkBlacklist(specialist);
    specialist.moderationStatus = moderationCheck.approved
      ? "approved"
      : "pending";
    specialist.moderationMeta = {
      checkedBy: "blacklist",
      aiFlags: moderationCheck.flags,
      aiReason: moderationCheck.reason,
      checkedAt: new Date(),
    };

    const updated = await specialist.save();

    res.json(updated);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

/** READ ALL */
export const getSpecialists = async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;

    let filter = {};
    if (userRole !== "admin") {
      filter = { author: userId };
    }
    const specialists = await Specialist.find(filter);

    res.json(specialists);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/** READ ONE */
export const getSpecialistById = async (req, res) => {
  try {
    const specialist = await Specialist.findById(req.params.id);
    if (!specialist) {
      return res.status(404).json({ message: "Not found" });
    }
    res.json(specialist);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

/** DELETE */
export const deleteSpecialist = async (req, res) => {
  try {
    const specialist = req.specialist;

    if (specialist.imageUrl) {
      await deleteFromCloudinary(specialist.imageUrl);
    }

    if (specialist.portfolio && specialist.portfolio.length > 0) {
      await Promise.all(
        specialist.portfolio.map((imgUrl) => deleteFromCloudinary(imgUrl)),
      );
    }
    await Specialist.findByIdAndDelete(specialist._id);

    res.json({
      message: "Specialist and all associated images deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const ALLOWED_MODERATION_STATUSES = [
  "pending",
  "approved",
  "suspended",
  "blacklisted",
];

export const moderateSpecialist = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reason = "" } = req.body;

    if (!ALLOWED_MODERATION_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `Invalid status. Allowed: ${ALLOWED_MODERATION_STATUSES.join(", ")}`,
      });
    }

    const existing = await Specialist.findById(id)
      .select("moderationStatus")
      .lean();

    if (!existing) {
      return res.status(404).json({ message: "Specialist not found" });
    }

    const trimmedReason = reason.trim();

    const update = {
      moderationStatus: status,
      moderationMeta: {
        checkedBy: "admin",
        aiFlags: [],
        aiReason: trimmedReason,
        checkedAt: new Date(),
      },
    };

    if (status === "blacklisted") {
      update.blacklistReason = trimmedReason;
      update.blacklistedAt = new Date();
    } else if (status === "approved") {
      update.blacklistReason = "";
      update.blacklistedAt = null;
    }

    const specialist = await Specialist.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true },
    )
      .populate("author", "email")
      .lean();

    if (existing.moderationStatus !== status) {
      const recipientEmail =
        specialist.contacts?.email || specialist.author?.email;
      const specialistName =
        specialist.name?.uk ||
        specialist.name?.en ||
        specialist.name?.nl ||
        "Спеціалісте";

      if (recipientEmail) {
        sendModerationStatusEmail({
          to: recipientEmail,
          specialistName,
          status,
          reason: trimmedReason,
        }).catch((err) => {
          console.error("[Mail] Admin moderation notify error:", err.message);
        });
      }
    }

    res.json({
      message: `Moderation status updated to "${status}"`,
      data: specialist,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
