import mongoose from "mongoose";
import { normalizeLanguages } from "../helper/normalizeLanguages.js";
import { durationMinutesField } from "./fields/durationMinutes.js";

const eventScheduleSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    specialist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Specialist",
      required: false,
    },
    rrule: {
      type: String,
      required: true,
      trim: true,
    },
    time: {
      type: String,
      required: true,
      trim: true,
    },
    durationMinutes: durationMinutesField(),
    timezone: {
      type: String,
      default: "Europe/Amsterdam",
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      default: null, // null
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    seats: {
      type: Number,
      required: true,
      min: 1,
    },
    type: {
      type: String,
      enum: ["online", "location"],
      default: "online",
    },
    location: {
      city: { type: String, default: "" },
      address: { type: String, default: "" },
    },
    languages: {
      type: [String],
      default: ["en"],
      set: normalizeLanguages,
    },
    excludedDates: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true },
);

eventScheduleSchema.index({ isActive: 1, startDate: 1, endDate: 1 });

export const EventSchedule = mongoose.model(
  "EventSchedule",
  eventScheduleSchema,
);
