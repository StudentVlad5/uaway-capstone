import { deleteFromCloudinary } from "../middlewares/uploadMiddleware.middleware.js";
import User from "../models/user.model.js";

const FORBIDDEN_OBJECT_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

const ALLOWED_SELF_UPDATE_FIELDS = [
  "firstName",
  "lastName",
  "city",
  "phone",
  "locale",
];

const ALLOWED_ADMIN_UPDATE_FIELDS = [
  ...ALLOWED_SELF_UPDATE_FIELDS,
  "role",
  "status",
];

/**
 * Safely picks allowed scalar fields and nested contacts keys into a $set payload.
 */
function buildUpdatePayload(body, allowedFields) {
  const fieldsToUpdate = {};

  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      fieldsToUpdate[field] = body[field];
    }
  }

  const { contacts } = body;
  if (
    typeof contacts === "object" &&
    contacts !== null &&
    !Array.isArray(contacts)
  ) {
    for (const key of Object.keys(contacts)) {
      if (!FORBIDDEN_OBJECT_KEYS.has(key)) {
        fieldsToUpdate[`contacts.${key}`] = contacts[key];
      }
    }
  }

  return fieldsToUpdate;
}

export async function getMyProfile(req, res) {
  try {
    // req.user.id is attached by authMiddleware after JWT verification
    const user = await User.findById(req.user.id).select("-password");
    if (!user) {
      return res.status(404).json({
        code: "USER_NOT_FOUND",
        message: "User not found",
      });
    }
    res.status(200).json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
}

export async function updateMyProfile(req, res) {
  try {
    // Only allow safe self-service fields; role and status are strictly excluded
    const fieldsToUpdate = buildUpdatePayload(
      req.body,
      ALLOWED_SELF_UPDATE_FIELDS,
    );

    if (Object.keys(fieldsToUpdate).length === 0) {
      return res.status(400).json({
        code: "NO_VALID_FIELDS",
        message: "No valid fields to update",
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: fieldsToUpdate },
      { new: true, runValidators: true },
    ).select("-password");

    if (!user) {
      return res.status(404).json({
        code: "USER_NOT_FOUND",
        message: "User not found",
      });
    }

    res.status(200).json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
}

// Controller for POST /api/profile/avatar
export async function uplAvatar(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({
        code: "FILE_REQUIRED",
        message: "No file provided",
      });
    }

    const avatarUrl = req.file.path;
    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { avatarUrl },
      { new: true },
    ).select("-password");

    if (!updatedUser) {
      return res.status(404).json({
        code: "USER_NOT_FOUND",
        message: "User not found",
      });
    }

    res.status(200).json({
      code: "AVATAR_UPDATED",
      message: "Avatar updated",
      avatarUrl: updatedUser.avatarUrl,
    });
  } catch (error) {
    console.error("Error uploading avatar:", error);
    res.status(500).json({
      code: "AVATAR_UPLOAD_ERROR",
      message: "Server error while uploading avatar",
    });
  }
}

export const getAllUsers = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim().slice(0, 80)
        : "";
    const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const role = typeof req.query.role === "string" ? req.query.role : "";

    const query = {
      $and: [
        search
          ? {
              $or: [
                { firstName: new RegExp(safeSearch, "i") },
                { lastName: new RegExp(safeSearch, "i") },
                { email: new RegExp(safeSearch) },
              ],
            }
          : {},
        role ? { role } : {},
      ],
    };

    const users = await User.find(query)
      .select("-password")
      .limit(limit)
      .skip((page - 1) * limit)
      .exec();

    const count = await User.countDocuments(query);

    res.json({
      users,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Admin-only endpoint: allows updating role and status via explicit allowlist
export const updateAnyUser = async (req, res) => {
  try {
    const fieldsToUpdate = buildUpdatePayload(
      req.body,
      ALLOWED_ADMIN_UPDATE_FIELDS,
    );

    if (Object.keys(fieldsToUpdate).length === 0) {
      return res.status(400).json({
        code: "NO_VALID_FIELDS",
        message: "No valid fields to update",
      });
    }

    const update = { $set: fieldsToUpdate };
    if (
      fieldsToUpdate.role !== undefined ||
      fieldsToUpdate.status !== undefined
    ) {
      update.$inc = { tokenVersion: 1 };
    }

    const updatedUser = await User.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    }).select("-password");

    if (!updatedUser) {
      return res.status(404).json({
        code: "USER_NOT_FOUND",
        message: "User not found",
      });
    }

    res.json(updatedUser);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteAnyUser = async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Fetch user to retrieve avatarUrl before deletion
    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        code: "USER_NOT_FOUND",
        message: "User not found",
      });
    }

    // 2. Delete user's avatar from Cloudinary if present
    if (user.avatarUrl) {
      await deleteFromCloudinary(user.avatarUrl);
    }

    // 3. Remove user document from database
    await User.findByIdAndDelete(id);

    res.json({
      code: "USER_DELETED",
      message: "User and associated images deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const toggleFavorite = async (req, res) => {
  try {
    const { specialistId } = req.body;
    const userId = req.user.id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        code: "USER_NOT_FOUND",
        message: "User not found",
      });
    }

    const index = user.favorites.indexOf(specialistId);

    if (index === -1) {
      user.favorites.push(specialistId);
      await user.save();
      return res.status(200).json({
        code: "FAVORITE_ADDED",
        message: "Added to favorites",
        favorites: user.favorites,
      });
    }

    user.favorites.splice(index, 1);
    await user.save();
    return res.status(200).json({
      code: "FAVORITE_REMOVED",
      message: "Removed from favorites",
      favorites: user.favorites,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getFavorites = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate("favorites");
    if (!user) {
      return res.status(404).json({
        code: "USER_NOT_FOUND",
        message: "User not found",
      });
    }

    res.status(200).json(user.favorites);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getFavoriteIds = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("favorites");
    if (!user) {
      return res.status(404).json({
        code: "USER_NOT_FOUND",
        message: "User not found",
      });
    }

    res.status(200).json(user.favorites);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
