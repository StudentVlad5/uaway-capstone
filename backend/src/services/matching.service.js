import mongoose from "mongoose";
import Specialist from "../models/specialist.model.js";
import User from "../models/user.model.js";

// Platform-wide prior constants for Bayesian Rating
const BAYESIAN_PRIOR_WEIGHT = 5; // Minimum reviews threshold (m)
const PLATFORM_DEFAULT_MEAN = 4.2; // Baseline platform average rating (C)

/**
 * Computes Bayesian average rating to prevent new specialists with a single 5-star review
 * from outranking established specialists with dozens of reviews.
 */
export function calculateBayesianRating(
  avgRating = 0,
  reviewsCount = 0,
  platformMean = PLATFORM_DEFAULT_MEAN,
  priorWeight = BAYESIAN_PRIOR_WEIGHT,
) {
  if (!reviewsCount || reviewsCount <= 0) {
    return Number(platformMean.toFixed(3));
  }
  const score =
    (reviewsCount * avgRating + priorWeight * platformMean) /
    (reviewsCount + priorWeight);
  return Number(score.toFixed(3));
}

/**
 * Computes specialist Risk Score (0 = lowest risk, 100 = critical risk)
 * based on cancellations, ignored offers, and disputes.
 */
export function calculateSpecialistRiskScore(metrics = {}) {
  const {
    completedOrders = 0,
    cancelledBySpecialist = 0,
    ignoredOffersCount = 0,
    disputesCount = 0,
  } = metrics;

  const totalInteractions = Math.max(
    1,
    completedOrders + cancelledBySpecialist + ignoredOffersCount,
  );

  const cancellationRate = cancelledBySpecialist / totalInteractions;
  const ignoreRate = ignoredOffersCount / totalInteractions;
  const disputeRate =
    disputesCount / Math.max(1, completedOrders + disputesCount);

  const rawRisk = cancellationRate * 45 + ignoreRate * 25 + disputeRate * 50;

  return Math.min(100, Math.max(0, Math.round(rawRisk)));
}

/**
 * Computes Client Trust Score (0 = untrusted, 100 = highly reliable)
 * based on verification status, completion history, and client-side cancellations.
 */
export function calculateClientTrustScore(user) {
  let score = 70; // Base starting trust for registered users

  if (user.emailVerified) score += 10;
  if (user.phoneVerified) score += 10;

  const stats = user.clientStats || {};
  const completed = stats.ordersCompleted || 0;
  const cancelled = stats.ordersCancelledByClient || 0;
  const disputesLost = stats.disputesLost || 0;

  score += Math.min(10, completed * 2);
  score -= cancelled * 8;
  score -= disputesLost * 20;

  return Math.min(100, Math.max(0, Math.round(score)));
}

/**
 * Computes composite Match Score (0..100) for ranking candidate specialists.
 */
export function calculateMatchScore({
  specialist,
  distanceKm,
  maxRadiusKm,
  estimatedBudget,
  urgency,
}) {
  // 1. Proximity score (0..1) - closer specialists score higher
  const effectiveRadius = Math.max(1, maxRadiusKm);
  const distanceFactor = Math.max(0, 1 - distanceKm / effectiveRadius);

  // 2. Quality score based on Bayesian rating normalized to 0..1
  const bayesian =
    specialist.bayesianScore > 0
      ? specialist.bayesianScore
      : calculateBayesianRating(specialist.rating, specialist.reviewsCount);
  const ratingFactor = Math.min(1, Math.max(0, bayesian / 5));

  // 3. Budget compatibility score (0..1)
  let budgetFactor = 0.8; // Neutral default when budget is not specified
  if (typeof estimatedBudget === "number" && estimatedBudget > 0) {
    if (estimatedBudget >= specialist.minOrder) {
      budgetFactor = 1.0;
    } else {
      budgetFactor = Math.max(
        0.2,
        estimatedBudget / Math.max(1, specialist.minOrder),
      );
    }
  }

  // 4. Reliability & responsiveness score (0..1)
  const riskScore =
    specialist.performanceMetrics?.riskScore ??
    calculateSpecialistRiskScore(specialist.performanceMetrics);
  const reliabilityFactor = Math.max(0, 1 - riskScore / 100);

  // Bonus for verified documents or company entities on urgent/large requests
  let entityBonus = 0;
  if (specialist.performanceMetrics?.isVerifiedDocuments) entityBonus += 0.04;
  if (specialist.entityType === "company" && urgency === "urgent_now") {
    entityBonus += 0.03;
  }

  const weighted =
    distanceFactor * 0.35 +
    ratingFactor * 0.3 +
    budgetFactor * 0.15 +
    reliabilityFactor * 0.2 +
    entityBonus;

  return Number(Math.min(100, weighted * 100).toFixed(2));
}

/**
 * Finds and ranks eligible specialists using MongoDB 2dsphere geospatial query,
 * mutual blacklist filtering, availability status, and composite Match Score.
 */
export async function findAndRankSpecialists({
  clientId,
  category,
  lat,
  lng,
  searchRadiusKm = 25,
  estimatedBudget = null,
  urgency = "scheduled",
  excludedSpecialistIds = [],
  limit = 10,
}) {
  const clientUser = await User.findById(clientId).select(
    "blockedSpecialists status blacklist",
  );

  if (!clientUser || clientUser.isGloballyBlocked()) {
    throw new Error("Client account is blocked or inactive");
  }

  // Build exclusion list: already tried specialists + client's personal blacklist
  const clientBlockedIds = (clientUser.blockedSpecialists || []).map(
    (entry) => new mongoose.Types.ObjectId(entry.specialist),
  );
  const excludedObjectIds = [
    ...excludedSpecialistIds.map((id) => new mongoose.Types.ObjectId(id)),
    ...clientBlockedIds,
  ];

  const maxDistanceMeters = searchRadiusKm * 1000;

  const candidates = await Specialist.aggregate([
    {
      $geoNear: {
        near: {
          type: "Point",
          coordinates: [Number(lng), Number(lat)],
        },
        distanceField: "distanceMeters",
        maxDistance: maxDistanceMeters,
        spherical: true,
        query: {
          isActive: true,
          moderationStatus: "approved",
          "availability.status": "available",
          author: { $ne: new mongoose.Types.ObjectId(clientId) },
          _id: { $nin: excludedObjectIds },
          // Exclude specialists who personally blacklisted this client
          "blockedUsers.user": { $ne: new mongoose.Types.ObjectId(clientId) },
          $or: [{ category }, { secondaryCategories: category }],
        },
      },
    },
    {
      $addFields: {
        distanceKm: { $round: [{ $divide: ["$distanceMeters", 1000] }, 2] },
      },
    },
    {
      // Ensure the request falls within the specialist's own max travel radius
      $match: {
        $expr: {
          $lte: ["$distanceKm", { $ifNull: ["$location.serviceRadiusKm", 25] }],
        },
      },
    },
    { $limit: 50 },
  ]);

  // Rank candidates by composite Match Score
  const ranked = candidates
    .map((specialist) => {
      const matchScore = calculateMatchScore({
        specialist,
        distanceKm: specialist.distanceKm,
        maxRadiusKm: searchRadiusKm,
        estimatedBudget,
        urgency,
      });

      return {
        specialist,
        distanceKm: specialist.distanceKm,
        matchScore,
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, limit);

  return ranked;
}
