import cron from "node-cron";
import { ActiveEvents } from "../models/activeEvents.model.js";

cron.schedule("0 0,12 * * *", async () => {
  console.log("🕒 [Cron Job]: Запуск планової архівації подій...");

  try {
    const now = new Date();

    const result = await ActiveEvents.updateMany(
      {
        status: "active",
        date: { $lt: now }, // Всі активні події, дата яких менша за поточну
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
