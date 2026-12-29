import cron from "node-cron";
import { ActiveEvents } from "../models/activeEvents.model.js";

// Щогодини перевіряємо й архівуємо завершені події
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
          // Нова модель: архівуємо строго після часу завершення
          { endsAtUtc: { $type: "date", $lt: now } },
          // Fallback для старих записів без endsAtUtc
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
        `✅ [Cron Job]: Успішно архівовано подій: ${result.modifiedCount}`,
      );
    }
  } catch (error) {
    console.error("❌ [Cron Job]: Помилка під час архівації:", error.message);
  }
});

console.log("🚀 Планувальник завдань (Cron) запущено (щогодини)");
