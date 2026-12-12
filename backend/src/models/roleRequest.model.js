import mongoose from "mongoose";
const { Schema, model, models } = mongoose;

const RoleRequestSchema = new Schema({
  userId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  requestedRole: {
    type: String,
    enum: ["seller", "admin"],
    required: true,
  },
  status: {
    type: String,
    enum: ["pending", "approved", "rejected"],
    default: "pending",
  },
  adminComment: { type: String, trim: true }, // Причина відмови або коментар адміна
  createdAt: { type: Date, default: Date.now },
});

export default models.RoleRequest || model("RoleRequest", RoleRequestSchema);
