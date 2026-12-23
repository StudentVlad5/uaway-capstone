import mongoose from "mongoose";
import crypto from "crypto";

const { Schema, model, models } = mongoose;

const LocationSchema = new Schema(
  {
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    postalCode: { type: String, trim: true },
    country: { type: String, default: "NL", trim: true },
    lat: { type: Number },
    lng: { type: Number },

    geo: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: undefined,
      },
    },
    serviceRadiusKm: { type: Number, default: 25, min: 1, max: 500 },
  },
  { _id: false },
);

const MultiLangSchema = new Schema(
  {
    uk: { type: String, trim: true },
    en: { type: String, trim: true },
    nl: { type: String, trim: true },
    de: { type: String, trim: true },
    pl: { type: String, trim: true },
  },
  { _id: false },
);

// if entityType === "company"
const CompanyDetailsSchema = new Schema(
  {
    legalName: { type: String, trim: true }, //"Bouwgroep Van Dijk B.V."
    tradeName: { type: String, trim: true }, // Brand name if different from legal name
    registrationNumber: { type: String, trim: true }, // KvK (NL) / HRB (DE) / ЄДРПОУ
    vatNumber: { type: String, trim: true }, // BTW-nummer / USt-IdNr
    foundedYear: { type: Number },
    teamSize: { type: Number, default: 1, min: 1 },
    contactPersonName: { type: String, trim: true },
    contactPersonRole: { type: String, trim: true },
    website: { type: String, trim: true },
  },
  { _id: false },
);

// Financial details and account (hidden by default in public requests)
const BillingDetailsSchema = new Schema(
  {
    accountHolder: { type: String, trim: true },
    iban: { type: String, uppercase: true, trim: true },
    bic: { type: String, uppercase: true, trim: true },
    bankName: { type: String, trim: true },
    invoicingEmail: { type: String, lowercase: true, trim: true },
    taxStatus: {
      type: String,
      enum: ["zzp", "bv_gmbh", "kor_exempt", "private", "other"],
      default: "zzp",
    },
  },
  { _id: false },
);

const SpecialistSchema = new Schema(
  {
    // Unique code for the specialist/company (e.g., UAW-M-8F3A21 or UAW-C-94B10E)
    specialistCode: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },

    // Service provider type: independent professional (sole trader/self-employed) or company
    entityType: {
      type: String,
      enum: ["individual", "company"],
      default: "individual",
      index: true,
    },

    // Owning user account (a company or admin account can manage multiple specialist profiles)
    author: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    isActive: { type: Boolean, default: true, index: true },

    // Availability toggle for real-time orders from Redis queue
    availability: {
      status: {
        type: String,
        enum: ["available", "busy", "vacation", "offline"],
        default: "available",
        index: true,
      },
      updatedAt: { type: Date, default: Date.now },
      vacationUntil: { type: Date, default: null },
    },

    // Blacklist and moderation of the specialist
    moderationStatus: {
      type: String,
      enum: ["pending", "approved", "suspended", "blacklisted"],
      default: "approved",
      index: true,
    },
    blacklistReason: { type: String, trim: true },
    blacklistedAt: { type: Date },
    moderationMeta: {
      checkedBy: {
        type: String,
        enum: ["blacklist", "ai", "admin", "none"],
        default: "none",
      },
      aiFlags: [{ type: String }], // ["spam_scam", "illegal_adult", "profanity", "off_topic", "nsfw_image"]
      aiReason: { type: String, trim: true },
      checkedAt: { type: Date, default: null },
    },

    // Personal blacklist of clients, from whom this specialist/company will not accept orders
    blockedUsers: [
      {
        user: { type: Schema.Types.ObjectId, ref: "User" },
        reason: { type: String, trim: true },
        blockedAt: { type: Date, default: Date.now },
      },
    ],

    name: { type: MultiLangSchema, required: true },
    specialty: { type: MultiLangSchema, required: true },
    education: { type: MultiLangSchema },
    description: { type: MultiLangSchema },

    companyDetails: {
      type: CompanyDetailsSchema,
      default: () => ({}),
    },

    billing: {
      type: BillingDetailsSchema,
      select: false, // Not returned in public APIs without an explicit `.select("+billing")`
    },

    imageUrl: { type: String },

    // Rating and metrics for Bayesian Rating and Risk Score
    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
      index: true,
    },
    reviewsCount: { type: Number, default: 0, min: 0 },
    bayesianScore: { type: Number, default: 0, index: true },

    performanceMetrics: {
      completedOrders: { type: Number, default: 0 },
      cancelledBySpecialist: { type: Number, default: 0 },
      ignoredOffersCount: { type: Number, default: 0 },
      disputesCount: { type: Number, default: 0 },
      avgResponseTimeSec: { type: Number, default: 0 },
      riskScore: { type: Number, default: 0, min: 0, max: 100 }, // 0 = reliable, 100 = crutial risk
      isVerifiedDocuments: { type: Boolean, default: false },
    },

    languages: {
      type: [
        {
          type: String,
          enum: ["uk", "en", "nl", "de", "pl", "ru", "fr", "tr", "ar"],
        },
      ],
      default: [],
    },

    email: {
      type: String,
      lowercase: true,
      trim: true,
    },
    phone: { type: String, trim: true },
    instagram: { type: String, trim: true },
    telegram: { type: String, trim: true },
    whatsapp: { type: String, trim: true },

    portfolio: [{ type: String }],

    minOrder: { type: Number, required: true, min: 0 },
    calloutFee: {
      type: Number,
      default: 0, // 0 = free visit/estimate, > 0 = paid diagnostic if repair is declined
      min: 0,
    },

    location: LocationSchema,

    // Main category + additional categories (useful for companies that cover multiple directions)
    category: { type: String, required: true, index: true },
    secondaryCategories: [{ type: String }],
  },
  { timestamps: true },
);

// Geospatial index for quickly finding service providers within a radius R ($geoNear / $nearSphere)
SpecialistSchema.index({ "location.geo": "2dsphere" });

// Composite index for finding active, available, and unblocked specialists in a category
SpecialistSchema.index({
  category: 1,
  isActive: 1,
  moderationStatus: 1,
  "availability.status": 1,
  bayesianScore: -1,
});

// Pre-save hook: generating the specialist/company code and synchronizing GeoJSON coordinates
SpecialistSchema.pre("save", function (next) {
  // 1. Generate specialistCode if it doesn't exist
  if (!this.specialistCode) {
    const prefix = this.entityType === "company" ? "UAW-C" : "UAW-M";
    const randomHex = crypto.randomBytes(3).toString("hex").toUpperCase();
    this.specialistCode = `${prefix}-${randomHex}`;
  }

  // 2. Synchronize location.lat / location.lng -> location.geo.coordinates [lng, lat]
  if (
    this.location &&
    typeof this.location.lng === "number" &&
    typeof this.location.lat === "number" &&
    !Number.isNaN(this.location.lng) &&
    !Number.isNaN(this.location.lat)
  ) {
    this.location.geo = {
      type: "Point",
      coordinates: [this.location.lng, this.location.lat],
    };
  }

  next();
});

export default models.Specialist || model("Specialist", SpecialistSchema);
