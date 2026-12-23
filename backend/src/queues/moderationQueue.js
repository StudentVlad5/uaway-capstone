import { Queue } from "bullmq";
import IORedis from "ioredis";

const connection = new IORedis(
  process.env.REDIS_URL || "redis://localhost:6379",
  {
    maxRetriesPerRequest: null,
  },
);

export const moderationQueue = new Queue("content-moderation", {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 3000 },
    removeOnComplete: 100,
    removeOnFail: 200,
  },
});

export const enqueueSpecialistModeration = async (specialistId) => {
  await moderationQueue.add("check-specialist", {
    specialistId: String(specialistId),
  });
};
