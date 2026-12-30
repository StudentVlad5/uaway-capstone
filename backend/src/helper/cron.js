import cron from "node-cron";
import { ActiveEvents } from "../models/activeEvents.model.js";

// Check and archive completed events every hour
cron.schedule("0 * * * *", async () => {
  console.log("🕒 [Cron Job]: Starting scheduled event archival...");

  try {
    const now = new Date();
    const startOfTodayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );

    const result = await ActiveEvents.updateMany(
      {
        status: "active",
        $or: [
          // New model: archive strictly after the event end time
          { endsAtUtc: { $type: "date", $lt: now } },
          // Fallback for legacy records without endsAtUtc
          {
            endsAtUtc: { $exists: false },
            date: { $lt: startOfTodayUtc },
          },
          {
            endsAtUtc: null,
            date: { $lt: startOfTodayUtc },
          },
        ],
      },
      {
        $set: { status: "archived" },
      },
    );

    if (result.modifiedCount > 0) {
      console.log(
        `✅ [Cron Job]: Successfully archived events: ${result.modifiedCount}`,
      );
    }
  } catch (error) {
    console.error("❌ [Cron Job]: Error during archival:", error.message);
  }
});

console.log("🚀 Task scheduler (Cron) started (hourly)");
