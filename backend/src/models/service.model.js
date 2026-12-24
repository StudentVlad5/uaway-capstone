import mongoose from "mongoose";
const { Schema, model, models } = mongoose;

// Schema for translatable text fields (all 5 supported locales)
const translatableStringSchema = {
  uk: { type: String, required: true },
  nl: { type: String, required: true },
  de: { type: String, required: true },
  en: { type: String, required: true },
  pl: { type: String, required: true },
};

// Main schema for service / specialist listing
const ServiceSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    specialistName: {
      type: String,
      required: true,
    },

    serviceName: {
      type: translatableStringSchema,
      required: true,
    },

    specialistDescription: {
      type: translatableStringSchema,
      required: false,
    },

    serviceDescription: {
      type: translatableStringSchema,
      required: true,
    },

    tags: {
      type: [String],
      default: [],
    },

    avatar: {
      type: String,
      default: null,
    },

    location: {
      city: { type: String, required: true },
      online: { type: Boolean, default: false },
    },

    pricingModel: {
      type: String,
      enum: ["hourly", "fixed", "free_consultation"],
      required: true,
    },

    price: {
      type: Number,
      required: false,
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
  },
  {
    timestamps: true,
  },
);

// Full-text search index across all 5 languages
ServiceSchema.index({
  "serviceName.uk": "text",
  "serviceName.nl": "text",
  "serviceName.de": "text",
  "serviceName.en": "text",
  "serviceName.pl": "text",
  "specialistDescription.uk": "text",
  "specialistDescription.nl": "text",
  "specialistDescription.de": "text",
  "specialistDescription.en": "text",
  "specialistDescription.pl": "text",
});

// Separate standard indexes for filtering
ServiceSchema.index({ tags: 1 });
ServiceSchema.index({ "location.city": 1 });

export default models.Service || model("Service", ServiceSchema);
