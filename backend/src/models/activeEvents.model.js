import mongoose from "mongoose";
import { normalizeLanguages } from "../helper/normalizeLanguages.js";
import { computeEventUtcBounds } from "../helper/eventDateTime.js";
const { Schema, model } = mongoose;

const ActiveEventsSchema = new Schema(
  {
    eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true },
    date: { type: Date, required: [true, "Event date is required"] },
    time: { type: String, required: true }, // "18:30"
    price: { type: Number, required: true, min: 0 },
    seats: { type: Number, required: true, min: 1 },
    booking: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: function (v) {
          return v <= this.seats;
        },
        message: "Booking cannot exceed total seats",
      },
    },
    vacancies: {
      type: Number,
      default: function () {
        return this.seats - this.booking;
      },
    },
    location: {
      city: { type: String, required: true },
      address: { type: String, default: "" },
    },
    status: {
      type: String,
      enum: ["active", "blocked", "archived"],
      default: "active",
    },
    type: {
      type: String,
      enum: ["online", "location"],
      default: "online",
    },
    scheduleId: {
      type: Schema.Types.ObjectId,
      ref: "EventSchedule",
      default: null,
      index: true,
    },
    languages: {
      type: [String],
      default: ["en"],
      set: normalizeLanguages,
    },
    // Normalized local date key ("YYYY-MM-DD") used to match virtual schedule instances
    dateKey: {
      type: String,
      default: null,
      trim: true,
    },
    timezone: {
      type: String,
      default: "Europe/Amsterdam",
      trim: true,
    },
    durationMinutes: {
      type: Number,
      default: 120,
      min: 1,
      max: 10080,
      validate: {
        validator: Number.isInteger,
        message: "durationMinutes must be an integer",
      },
    },
    startsAtUtc: {
      type: Date,
      default: null,
      index: true,
    },
    endsAtUtc: {
      type: Date,
      default: null,
      index: true,
    },
  },
  { timestamps: true, versionKey: false },
);

ActiveEventsSchema.pre("save", function (next) {
  if (
    this.isNew ||
    this.isModified("date") ||
    this.isModified("time") ||
    this.isModified("timezone") ||
    this.isModified("durationMinutes")
  ) {
    const { startsAtUtc, endsAtUtc } = computeEventUtcBounds({
      date: this.date,
      time: this.time,
      timezone: this.timezone || "Europe/Amsterdam",
      durationMinutes: this.durationMinutes || 120,
    });
    this.startsAtUtc = startsAtUtc;
    this.endsAtUtc = endsAtUtc;
  }
  next();
});

// Prevent duplicate materialized instances for the same schedule and date.
// partialFilterExpression ensures standalone events (scheduleId: null) are ignored.
ActiveEventsSchema.index(
  { scheduleId: 1, dateKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      scheduleId: { $type: "objectId" },
      dateKey: { $type: "string" },
    },
  },
);

// Speed up active/archived queries and future empty-instance cleanup jobs
ActiveEventsSchema.index({ date: 1, booking: 1 });

export const ActiveEvents = model("ActiveEvent", ActiveEventsSchema);
