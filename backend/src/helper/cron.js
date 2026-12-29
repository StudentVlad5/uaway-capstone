import cron from "node-cron";
import { ActiveEvents } from "../models/activeEvents.model.js";

cron.schedule("0 0,12 * * *", async () => {
  console.log("🕒 [Cron Job]: Запуск планової архівації подій...");

  try {
    const now = new Date();
    const startOfTodayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );

    const result = await ActiveEvents.updateMany(
      {
        status: "active",
        $or: [
          // New model: archive strictly after end time when endsAtUtc is present
          { endsAtUtc: { $type: "date", $lt: now } },
          // Legacy model fallback: only archive after the whole day has passed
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

    console.log(
      `✅ [Cron Job]: Успішно архівовано подій: ${result.modifiedCount}`,
    );
  } catch (error) {
    console.error("❌ [Cron Job]: Помилка під час архівації:", error.message);
  }
});

console.log("🚀 Планувальник завдань (Cron) запущено (двічі на добу)");
