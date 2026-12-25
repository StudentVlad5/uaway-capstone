import { Worker } from "bullmq";
import IORedis from "ioredis";
import Specialist from "../models/specialist.model.js";
import { checkBlacklist } from "../helper/moderationUtils.js";
import { moderateTextWithAI } from "../helper/aiModerationService.js";
import { sendModerationStatusEmail } from "../helper/moderationMailService.js";

const connection = new IORedis(
  process.env.REDIS_URL || "redis://localhost:6379",
  {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  },
);

const notifySpecialist = async (specialist, status, reason) => {
  const email = specialist?.contacts?.email || specialist?.author?.email;
  const name =
    specialist?.name?.uk ||
    specialist?.name?.en ||
    specialist?.name?.nl ||
    "Спеціалісте";

  if (!email) return;

  await sendModerationStatusEmail({
    to: email,
    specialistName: name,
    status,
    reason,
  });
};

export const startModerationWorker = () => {
  const worker = new Worker(
    "content-moderation",
    async (job) => {
      const { specialistId } = job.data;
      const specialist = await Specialist.findById(specialistId)
        .populate("author", "email")
        .lean();
      if (!specialist) return;

      // 1. Миттєва перевірка по чорному списку (безкоштовно, без запиту в AI)
      const basicResult = checkBlacklist(specialist);
      if (!basicResult.approved) {
        await Specialist.findByIdAndUpdate(specialistId, {
          $set: {
            moderationStatus: "pending",
            moderationMeta: {
              checkedBy: "blacklist",
              aiFlags: basicResult.flags,
              aiReason: basicResult.reason,
              checkedAt: new Date(),
            },
          },
        });

        if (specialist.moderationStatus !== "pending") {
          await notifySpecialist(specialist, "pending", basicResult.reason);
        }
        return;
      }

      // 2. Глибока перевірка через Gemini Flash (контекст, спам, off-topic)
      const aiResult = await moderateTextWithAI(specialist);
      const nextStatus = aiResult.approved ? "approved" : "pending";

      await Specialist.findByIdAndUpdate(specialistId, {
        $set: {
          moderationStatus: nextStatus,
          moderationMeta: {
            checkedBy: aiResult.skipped ? "blacklist" : "ai",
            aiFlags: aiResult.flags,
            aiReason: aiResult.reason,
            checkedAt: new Date(),
          },
        },
      });

      if (specialist.moderationStatus !== nextStatus) {
        await notifySpecialist(specialist, nextStatus, aiResult.reason);
      }
    },
    {
      connection,
      concurrency: 2,
      drainDelay: 30000, // пауза 30 с, коли черга порожня (замість 5 с)
      stalledInterval: 300000, // перевірка "завислих" задач раз на 5 хв (замість 30 с)
      lockDuration: 60000, // час утримання задачі 60 с
    },
  );

  worker.on("completed", (job) => {
    console.log(`[ModerationWorker] Job ${job.id} completed`);
  });

  worker.on("failed", (job, err) => {
    console.error(`[ModerationWorker] Job ${job?.id} failed:`, err.message);
  });

  console.log(
    "[ModerationWorker] Started listening on content-moderation queue",
  );
  return worker;
};
