// docker compose exec backend node src/scripts/migrateSpecialists.js

import dotenv from "dotenv";
import mongoose from "mongoose";
import Specialist from "../models/specialist.model.js";
import User from "../models/user.model.js";
import { calculateBayesianRating } from "../services/matching.service.js";

dotenv.config();

async function migrate() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("✅ Connected to MongoDB for migration");

    const specialists = await Specialist.find({});
    console.log(`Found ${specialists.length} specialists to migrate`);

    for (const spec of specialists) {
      // Ensure Bayesian score is initialized
      spec.bayesianScore = calculateBayesianRating(
        spec.rating || 0,
        spec.reviewsCount || 0,
      );

      // Default coordinates (Amsterdam center fallback) if existing test specialist lacks lat/lng
      if (
        !spec.location ||
        typeof spec.location.lat !== "number" ||
        typeof spec.location.lng !== "number"
      ) {
        spec.location = {
          ...(spec.location || {}),
          address: spec.location?.address || "Amsterdam, Netherlands",
          city: spec.location?.city || "Amsterdam",
          country: "NL",
          lat: 52.3676,
          lng: 4.9041,
          serviceRadiusKm: 30,
        };
      }

      // Trigger pre-save hook to generate specialistCode & GeoJSON location.geo
      await spec.save();

      // Link specialistProfile back to the owning User document
      if (spec.author) {
        await User.findByIdAndUpdate(spec.author, {
          specialistProfile: spec._id,
        });
      }

      console.log(
        `✔ Migrated ${spec.specialistCode} (${spec.name?.uk || spec.name?.en || spec._id})`,
      );
    }

    // Ensure 2dsphere and compound indexes exist
    await Specialist.syncIndexes();
    console.log("✅ Specialist indexes synced successfully");
    process.exit(0);
  } catch (error) {
    console.error("❌ Migration failed:", error);
    process.exit(1);
  }
}

migrate();
