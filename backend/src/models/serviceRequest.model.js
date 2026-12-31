import mongoose from "mongoose";
import crypto from "crypto";

const { Schema, model, models } = mongoose;

export const EMAIL_STATUS = Object.freeze({
  PENDING: "pending",
  SENT: "sent",
  FAILED: "failed",
  SKIPPED: "skipped",
});

export const DISPATCH_STATUS = Object.freeze({
  PENDING: "PENDING",
  DISPATCHED: "DISPATCHED",
  PENDING_RETRY: "PENDING_RETRY",
  NO_MATCH: "NO_MATCH",
  FAILED: "FAILED",
  CANCELLED: "CANCELLED",
});

const RequestLocationSchema = new Schema(
  {
    address: { type: String, required: true, trim: true },
    city: { type: String, trim: true },
    postalCode: { type: String, trim: true },
    country: { type: String, default: "NL", trim: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    geo: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number], // [lng, lat]
      },
    },
  },
  { _id: false },
);

// A History of Attempts to Assign Workers in a Redis / BullMQ Queue
const DispatchAttemptSchema = new Schema(
  {
    specialist: {
      type: Schema.Types.ObjectId,
      ref: "Specialist",
      required: true,
    },
    specialistCode: { type: String },
    matchScore: { type: Number },
    distanceKm: { type: Number },
    delivery: {
      emailStatus: {
        type: String,
        enum: Object.values(EMAIL_STATUS),
        default: EMAIL_STATUS.PENDING,
      },
      reminderScheduled: {
        type: Boolean,
        default: false,
      },
      expirationScheduled: {
        type: Boolean,
        default: false,
      },
      deliveredAt: {
        type: Date,
        default: null,
      },
    },
    reminderDelivery: {
      status: {
        type: String,
        enum: ["pending", "sending", "sent", "failed", "skipped"],
        default: "pending",
      },
      lockedUntil: { type: Date, default: null },
      sentAt: { type: Date, default: null },
      attempts: { type: Number, default: 0 },
    },

    // Unique ID of a one-time token for quick-action buttons in an email/notification
    offerTokenJti: { type: String, index: true },

    offeredAt: { type: Date, default: Date.now },
    reminderAt: { type: Date }, // Time of intermediate reminder (50% of the window)
    reminderSent: { type: Boolean, default: false },
    expiresAt: { type: Date, required: true },

    respondedAt: { type: Date },
    responseChannel: {
      type: String,
      enum: [
        "web_cabinet",
        "email_magic_link",
        "telegram_bot",
        "system_timeout",
      ],
    },
    outcome: {
      type: String,
      enum: ["pending", "accepted", "declined", "expired", "cancelled"],
      default: "pending",
    },
    declineReasonCode: {
      type: String,
      enum: [
        "busy_on_site",
        "too_far",
        "wrong_specialty",
        "budget_low",
        "other",
      ],
    },
    declineReason: { type: String, trim: true },
  },
  { _id: false },
);

const ServiceRequestSchema = new Schema(
  {
    // Public order code (e.g., REQ-2026-8F41C2)
    requestCode: {
      type: String,
      unique: true,
      uppercase: true,
      index: true,
    },

    // Idempotency key for preventing double button clicks on the frontend
    idempotencyKey: {
      type: String,
      trim: true,
    },

    // Client (User - even if they are registered as a service provider themselves)
    client: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Dispatch mode: direct to a specific specialist or auto-assignment within a radius
    dispatchMode: {
      type: String,
      enum: ["direct", "auto_dispatch"],
      default: "direct",
    },

    // Assigned specialist (filled immediately for direct or after accepting the offer in auto_dispatch)
    assignedSpecialist: {
      type: Schema.Types.ObjectId,
      ref: "Specialist",
      default: null,
      index: true,
    },

    // Current candidate to whom an active offer has been sent in Redis
    currentOfferSpecialist: {
      type: Schema.Types.ObjectId,
      ref: "Specialist",
      default: null,
      index: true,
    },
    currentOfferExpiresAt: {
      type: Date,
      default: null,
    },
    dispatchLockUntil: {
      type: Date,
      default: null,
      index: true,
    },
    dispatchLockOwner: {
      type: String,
      default: null,
    },
    dispatchStatus: {
      type: String,
      enum: Object.values(DISPATCH_STATUS),
      default: DISPATCH_STATUS.PENDING,
      index: true,
    },
    dispatchFailedAt: {
      type: Date,
      default: null,
    },
    dispatchFailureCode: {
      type: String,
      default: null,
    },
    activeDispatchEventId: {
      type: Schema.Types.ObjectId,
      ref: "OutboxEvent",
      default: null,
    },

    category: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    attachments: [{ type: String }], // Photos of the issue / object

    clonedFromRequest: {
      type: Schema.Types.ObjectId,
      ref: "ServiceRequest",
      default: null,
    },
    notificationStatus: {
      type: String,
      enum: ["pending", "sent", "failed"],
      default: "pending",
    },
    notificationError: { type: String, trim: true },

    // Client contacts for operational communication after order confirmation
    clientContact: {
      name: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true },
      preferredMessenger: {
        type: String,
        enum: ["phone", "whatsapp", "telegram", "email"],
        default: "phone",
      },
    },

    location: {
      type: RequestLocationSchema,
      required: true,
    },
    searchRadiusKm: { type: Number, default: 25, min: 1, max: 200 },

    // Budget and Urgency
    urgency: {
      type: String,
      enum: ["urgent_now", "today", "scheduled"],
      default: "scheduled",
    },
    scheduledDate: { type: Date, default: null },
    estimatedBudget: { type: Number, min: 0 },
    agreedPrice: { type: Number, min: 0 },
    currency: { type: String, default: "EUR" },

    // Lifecycle of the order
    status: {
      type: String,
      enum: [
        "searching", // In the search queue / awaiting acceptance by a specialist
        "accepted", // Specialist accepted the order
        "in_progress", // In progress
        "completed", // Completed
        "cancelled", // Cancelled by client or specialist
        "no_masters", // No specialists available within the radius
        "disputed", // Disputed
      ],
      default: "searching",
      index: true,
    },

    // Journal of cascading dispatch attempts
    dispatchHistory: [DispatchAttemptSchema],

    // Snapshot of scoring at the time of creation (for analytics and diploma formula verification)
    scoringSnapshot: {
      clientTrustScoreAtCreation: { type: Number },
      specialistRiskScoreAtAccept: { type: Number },
      winningMatchScore: { type: Number },
    },

    // Review and rating after completion (base for Bayesian Rating recalculation)
    review: {
      rating: { type: Number, min: 1, max: 5 },
      comment: { type: String, trim: true, maxlength: 1000 },
      createdAt: { type: Date },
    },

    cancellation: {
      cancelledBy: {
        type: String,
        enum: ["client", "specialist", "system", "user", "seller", "admin"],
      },
      reason: { type: String, trim: true },
      cancelledAt: { type: Date },
    },

    calloutFeeSnapshot: {
      type: Number,
      default: 0,
    },

    acceptedAt: { type: Date },
    startedAt: { type: Date },
    completedAt: { type: Date },
  },
  { timestamps: true },
);

ServiceRequestSchema.index(
  { client: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      idempotencyKey: { $type: "string" },
    },
  },
);
ServiceRequestSchema.index({ "location.geo": "2dsphere" });
ServiceRequestSchema.index({ status: 1, category: 1, createdAt: -1 });

ServiceRequestSchema.pre("save", function (next) {
  if (!this.requestCode) {
    const year = new Date().getFullYear();
    const randomHex = crypto.randomBytes(3).toString("hex").toUpperCase();
    this.requestCode = `REQ-${year}-${randomHex}`;
  }

  if (
    this.location &&
    typeof this.location.lng === "number" &&
    typeof this.location.lat === "number"
  ) {
    this.location.geo = {
      type: "Point",
      coordinates: [this.location.lng, this.location.lat],
    };
  }

  next();
});

export default models.ServiceRequest ||
  model("ServiceRequest", ServiceRequestSchema);
