import mongoose from "mongoose";
const { Schema, model, models } = mongoose;

const BlacklistEntrySchema = new Schema(
  {
    isBlacklisted: { type: Boolean, default: false, index: true },
    reason: { type: String, trim: true },
    blockedAt: { type: Date },
    blockedUntil: { type: Date, default: null }, // null = permanent block
    blockedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { _id: false },
);

const UserSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, select: false },
    // "specialist" has been added to the roles; a user with the "specialist" or "seller" role can still create orders as a client.
    role: {
      type: String,
      enum: ["user", "specialist", "seller", "admin"],
      default: "user",
    },

    // Linked specialist/company profiles managed by this user account
    specialistProfiles: [
      {
        type: Schema.Types.ObjectId,
        ref: "Specialist",
      },
    ],

    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    avatarUrl: { type: String },
    city: { type: String, trim: true },

    phone: { type: String, trim: true },
    emailVerified: { type: Boolean, default: false },
    verificationTokenEmail: { type: String, required: false },
    verificationTokenEmailExpires: { type: Date, required: false },
    phoneVerified: { type: Boolean, default: false },

    contacts: {
      website: { type: String, trim: true },
      linkedin: { type: String, trim: true },
      facebook: { type: String, trim: true },
    },

    locale: {
      type: String,
      enum: ["uk", "ua", "nl", "de", "en", "pl"],
      default: "uk",
    },

    status: {
      type: String,
      enum: ["active", "inactive", "blocked"],
      default: "active",
      index: true,
    },

    tokenVersion: {
      type: Number,
      default: 0,
    },

    // Global platform blacklist
    blacklist: {
      type: BlacklistEntrySchema,
      default: () => ({}),
    },

    // Personal blacklist: specialists/companies from which the client doesn't want to receive reviews or see in the listings
    blockedSpecialists: [
      {
        specialist: { type: Schema.Types.ObjectId, ref: "Specialist" },
        reason: { type: String, trim: true },
        blockedAt: { type: Date, default: Date.now },
      },
    ],

    // Client trust metrics (for calculating Client Trust Score and anti-fraud filtering)
    clientStats: {
      ordersCreated: { type: Number, default: 0 },
      ordersCompleted: { type: Number, default: 0 },
      ordersCancelledByClient: { type: Number, default: 0 },
      disputesLost: { type: Number, default: 0 },
      trustScore: { type: Number, default: 100, min: 0, max: 100 },
    },

    favorites: [{ type: Schema.Types.ObjectId, ref: "Specialist" }],
  },
  { timestamps: true },
);

// Virtual field for 'fullName'
UserSchema.virtual("fullName").get(function () {
  if (this.firstName && this.lastName) {
    return `${this.firstName} ${this.lastName}`;
  }
  if (this.firstName) {
    return this.firstName;
  }
  return this.email;
});

// Convenient method for checking if the user is globally blocked
UserSchema.methods.isGloballyBlocked = function () {
  if (this.status === "blocked") return true;
  if (this.blacklist?.isBlacklisted) {
    if (!this.blacklist.blockedUntil) return true;
    return new Date() < new Date(this.blacklist.blockedUntil);
  }
  return false;
};

UserSchema.set("toJSON", { virtuals: true });
UserSchema.set("toObject", { virtuals: true });

export default models.User || model("User", UserSchema);
