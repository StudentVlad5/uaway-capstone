import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
import mongoose from "mongoose";
import { ActiveEvents } from "../models/activeEvents.model.js";
import { computeEventUtcBounds } from "../helper/eventDateTime.js";

const isDryRun = process.argv.includes("--dry-run");

async function run() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error("Missing MONGO_URI / MONGODB_URI environment variable");
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  console.log(
    `Connected to MongoDB (${isDryRun ? "DRY RUN - no writes" : "LIVE RUN"})`,
  );

  const filter = {
    $or: [
      { startsAtUtc: null },
      { startsAtUtc: { $exists: false } },
      { endsAtUtc: null },
      { endsAtUtc: { $exists: false } },
    ],
  };

  const docs = await ActiveEvents.find(filter).lean();
  console.log(`Found ${docs.length} ActiveEvent documents missing UTC bounds.`);

  const updated = [];
  const invalid = [];

  for (const doc of docs) {
    try {
      const timezone = doc.timezone || "Europe/Amsterdam";
      const durationMinutes =
        Number.isInteger(doc.durationMinutes) && doc.durationMinutes > 0
          ? doc.durationMinutes
          : 120;

      const { startsAtUtc, endsAtUtc } = computeEventUtcBounds({
        date: doc.date,
        time: doc.time,
        timezone,
        durationMinutes,
      });

      if (
        !startsAtUtc ||
        !endsAtUtc ||
        Number.isNaN(new Date(startsAtUtc).getTime()) ||
        Number.isNaN(new Date(endsAtUtc).getTime())
      ) {
        invalid.push({
          _id: String(doc._id),
          status: doc.status,
          date: doc.date,
          time: doc.time,
          reason: "Computed invalid startsAtUtc/endsAtUtc",
        });
        continue;
      }

      if (!isDryRun) {
        await ActiveEvents.updateOne(
          { _id: doc._id },
          {
            $set: {
              timezone,
              durationMinutes,
              startsAtUtc,
              endsAtUtc,
            },
          },
        );
      }

      updated.push({
        _id: String(doc._id),
        status: doc.status,
        startsAtUtc,
        endsAtUtc,
      });
    } catch (err) {
      invalid.push({
        _id: String(doc._id),
        status: doc.status,
        date: doc.date,
        time: doc.time,
        reason: err?.message || "Unknown error",
      });
    }
  }

  console.log("\n=== Migration Report ===");
  console.log(`Processed: ${docs.length}`);
  console.log(`${isDryRun ? "Would update" : "Updated"}: ${updated.length}`);
  console.log(`Invalid / skipped: ${invalid.length}`);

  if (invalid.length > 0) {
    console.log("\nInvalid documents:");
    console.table(invalid);
  }

  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error("Migration failed:", err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
