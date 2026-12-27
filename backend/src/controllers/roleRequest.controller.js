import { sendStatusEmail } from "../helper/email_notifications.js";
import RoleRequest from "../models/roleRequest.model.js";
import User from "../models/user.model.js";

// Role weight map for comparing privilege levels
const ROLE_WEIGHT = {
  user: 0,
  specialist: 1,
  seller: 1,
  admin: 2,
};

const ALLOWED_DECISIONS = new Set(["approved", "rejected"]);

// 1. Create a role request (called by authenticated user)
export const createRequest = async (req, res) => {
  try {
    const { requestedRole } = req.body;
    const userId = req.user.id;

    // Validate requestedRole against known roles
    if (
      typeof requestedRole !== "string" ||
      !Object.prototype.hasOwnProperty.call(ROLE_WEIGHT, requestedRole)
    ) {
      return res.status(400).json({
        code: "INVALID_REQUESTED_ROLE",
        message: "Invalid requested role",
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        code: "USER_NOT_FOUND",
        message: "User not found",
      });
    }

    const currentWeight = ROLE_WEIGHT[user.role] ?? 0;
    const requestedWeight = ROLE_WEIGHT[requestedRole];

    // Prevent requesting the same or lower privilege role
    if (requestedWeight <= currentWeight) {
      return res.status(400).json({
        code: "ROLE_NOT_HIGHER",
        message: `You cannot request the role "${requestedRole}" because your current role is "${user.role}" or higher.`,
      });
    }

    // Ensure the user does not already have a pending request
    const existingRequest = await RoleRequest.findOne({
      userId,
      status: "pending",
    });
    if (existingRequest) {
      return res.status(400).json({
        code: "PENDING_REQUEST_EXISTS",
        message: "You already have an active pending request",
      });
    }

    const newRequest = await RoleRequest.create({ userId, requestedRole });
    res.status(201).json(newRequest);
  } catch (error) {
    res.status(500).json({
      code: "SERVER_ERROR",
      message: "Server error",
    });
  }
};

// 2. Get all role requests (admin only)
export const getRoleRequests = async (req, res) => {
  try {
    const requests = await RoleRequest.find()
      .populate("userId", "firstName lastName email role avatarUrl")
      .sort({ createdAt: -1 });
    res.status(200).json(requests);
  } catch (error) {
    res.status(500).json({
      code: "SERVER_ERROR",
      message: "Server error",
    });
  }
};

// 3. Approve or reject a role request (admin only)
export const updateRoleRequestStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, adminComment } = req.body;

    if (!ALLOWED_DECISIONS.has(status)) {
      return res.status(400).json({
        code: "INVALID_REQUEST_STATUS",
        message: 'Status must be either "approved" or "rejected"',
      });
    }

    const trimmedComment =
      typeof adminComment === "string" ? adminComment.trim() : "";

    // Атомарно забираємо заявку тільки якщо вона ще "pending"
    const roleRequest = await RoleRequest.findOneAndUpdate(
      { _id: id, status: "pending" },
      {
        $set: {
          status,
          adminComment: trimmedComment,
        },
      },
      { new: true },
    );

    if (!roleRequest) {
      const exists = await RoleRequest.exists({ _id: id });
      if (!exists) {
        return res.status(404).json({
          code: "ROLE_REQUEST_NOT_FOUND",
          message: "Role request not found",
        });
      }
      return res.status(400).json({
        code: "ROLE_REQUEST_ALREADY_PROCESSED",
        message: "This request has already been processed",
      });
    }

    // Update user role only when approved
    if (status === "approved") {
      const updatedUser = await User.findByIdAndUpdate(
        roleRequest.userId,
        {
          $set: { role: roleRequest.requestedRole },
          $inc: { tokenVersion: 1 },
        },
        { new: true },
      );

      if (!updatedUser) {
        // Відкат, щоб заявка не лишилася "approved" без існуючого користувача
        await RoleRequest.findByIdAndUpdate(id, {
          $set: { status: "pending", adminComment: "" },
        });
        return res.status(404).json({
          code: "USER_NOT_FOUND",
          message: "Requesting user not found",
        });
      }

      try {
        await sendStatusEmail(updatedUser.email, roleRequest.requestedRole);
      } catch (err) {
        console.error("Email error:", err);
      }
    }

    res.status(200).json({
      code:
        status === "approved"
          ? "ROLE_REQUEST_APPROVED"
          : "ROLE_REQUEST_REJECTED",
      message: `Request successfully ${status}`,
      roleRequest,
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        code: "INVALID_REQUEST_ID",
        message: "Invalid role request ID",
      });
    }
    res.status(500).json({
      code: "SERVER_ERROR",
      message: "Server error",
    });
  }
};

// 4. Delete a role request (admin only)
export const deleteRoleRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await RoleRequest.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({
        code: "ROLE_REQUEST_NOT_FOUND",
        message: "Role request not found",
      });
    }

    res.status(200).json({
      code: "ROLE_REQUEST_DELETED",
      message: "Role request deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      code: "SERVER_ERROR",
      message: "Server error",
    });
  }
};
