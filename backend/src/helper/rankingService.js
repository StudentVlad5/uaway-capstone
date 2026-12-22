// services/rankingService.js

const DEFAULT_BAYESIAN_M = 5; // Minimum reviews threshold (confidence factor)
const DEFAULT_GLOBAL_MEAN = 4.2; // Fallback C if platform has no rated specialists yet

// Ваги для режиму "recommended" (сума = 1.0)
const WEIGHT_QUALITY = 0.65; // Байєсівський рейтинг
const WEIGHT_PRICE = 0.35; // Доступність ціни (чим дешевше, тим вищий бал)

/**
 * Step 1: Bayesian Average Rating (0..5)
 * W = (v / (v + m)) * R + (m / (v + m)) * C
 */
export const calculateBayesianScore = (
  rating = 0,
  reviewsCount = 0,
  globalMean = DEFAULT_GLOBAL_MEAN,
  m = DEFAULT_BAYESIAN_M,
) => {
  const R = Number(rating) || 0;
  const v = Math.max(0, Number(reviewsCount) || 0);
  const C = Number(globalMean) || DEFAULT_GLOBAL_MEAN;

  // Cold start: specialists with 0 reviews shouldn't outrank proven masters
  if (v === 0) return Number(Math.min(C * 0.8, 3.8).toFixed(4));

  const W = (v / (v + m)) * R + (m / (v + m)) * C;
  return Number(W.toFixed(4));
};

/**
 * Step 2: Normalized Price Score (0..1)
 * Найдешевший майстер у вибірці отримує 1.0, найдорожчий — 0.0
 */
export const calculatePriceScore = (price, minPrice, maxPrice) => {
  const p = Number(price) || 0;
  if (maxPrice <= minPrice) return 1; // якщо у всіх однакова ціна
  if (p <= 0) return 0.5; // договірна / не вказана ціна — нейтральний бал

  const normalized = (maxPrice - p) / (maxPrice - minPrice);
  return Number(Math.min(1, Math.max(0, normalized)).toFixed(4));
};

/**
 * Step 3: Composite Ranking Score (0..1) — Ціна + Якість
 * Score = wQuality * W_norm + wPrice * priceScore
 */
export const calculateCompositeScore = ({
  bayesianScore,
  priceScore,
  wQuality = WEIGHT_QUALITY,
  wPrice = WEIGHT_PRICE,
}) => {
  const wNorm = Math.min(1, Math.max(0, bayesianScore / 5));
  const pNorm = Math.min(1, Math.max(0, priceScore));
  return Number((wQuality * wNorm + wPrice * pNorm).toFixed(4));
};

/**
 * Compute global mean rating (C) across active specialists with at least 1 review.
 */
export const getGlobalMeanRating = async (SpecialistModel) => {
  const [stats] = await SpecialistModel.aggregate([
    { $match: { isActive: true, reviewsCount: { $gt: 0 } } },
    { $group: { _id: null, globalMean: { $avg: "$rating" } } },
  ]);
  return stats?.globalMean
    ? Number(stats.globalMean.toFixed(2))
    : DEFAULT_GLOBAL_MEAN;
};

/**
 * Recalculate and persist `bayesianScore` for all active specialists.
 * Call from a seed script or nightly Cron job.
 */
export const syncAllBayesianScores = async (SpecialistModel) => {
  const C = await getGlobalMeanRating(SpecialistModel);
  const specialists = await SpecialistModel.find({ isActive: true })
    .select("_id rating reviewsCount")
    .lean();

  if (specialists.length === 0) return { updated: 0, globalMean: C };

  const bulkOps = specialists.map((sp) => ({
    updateOne: {
      filter: { _id: sp._id },
      update: {
        $set: {
          bayesianScore: calculateBayesianScore(sp.rating, sp.reviewsCount, C),
        },
      },
    },
  }));

  await SpecialistModel.bulkWrite(bulkOps);
  return { updated: bulkOps.length, globalMean: C };
};
