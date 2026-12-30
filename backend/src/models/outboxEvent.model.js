import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

const OutboxEventSchema = new Schema(
  {
    type: {
      type: String,
      required: true,
      index: true,
    },
    payload: {
      type: Schema.Types.Mixed,
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "processing", "processed", "failed"],
      default: "pending",
      index: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    maxAttempts: {
      type: Number,
      default: 5,
    },
    nextRunAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    lockedUntil: {
      type: Date,
      default: null,
      index: true,
    },
    lockOwner: {
      type: String,
      default: null,
      index: true,
    },
    lastError: {
      type: String,
      default: null,
    },
    processedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, versionKey: false },
);

// Fast lookup for pending/retryable and stale-locked jobs
OutboxEventSchema.index({ status: 1, nextRunAt: 1, lockedUntil: 1 });

export default models.OutboxEvent || model("OutboxEvent", OutboxEventSchema);
