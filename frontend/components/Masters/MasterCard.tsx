"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import defaultImage from "@/public/images/no-photo-available-icon.jpg";
import { Link } from "@/navigation";
import { ISpecialist } from "@/helper/types/specialist";
import { useLocale, useTranslations } from "next-intl";
import {
  Star,
  MapPin,
  ShieldCheck,
  ArrowUpRight,
  Globe,
  Images,
  ListChecks,
  Navigation,
  Plus,
  Check,
} from "lucide-react";
import Cookies from "js-cookie";
import { onFetchError } from "@/lib/Messages/NotifyMessages";
import { useFavorites } from "@/context/FavoritesContext";
import {
  calculateDistanceKm,
  Coordinates,
  useResolvedUserCoords,
} from "@/lib/Utils/specialistMetrics";

interface MasterCardProps {
  master: ISpecialist;
  userCoords?: Coordinates | null;
}

export default function MasterCard({ master, userCoords }: MasterCardProps) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const active = isFavorite(master._id);

  const locale = useLocale();
  const t = useTranslations("specialists");
  const token = Cookies.get("accessToken");

  const { coords: resolvedUserCoords, source: coordsSource } =
    useResolvedUserCoords(userCoords);

  const localizedName =
    master.name?.[locale as keyof typeof master.name] ||
    master.name?.en ||
    t("specialist_default");

  const localizedSpecialty =
    master.specialty?.[locale as keyof typeof master.specialty] ||
    master.specialty?.en ||
    "";

  const localizedDescription =
    master.description?.[locale as keyof typeof master.description] ||
    master.description?.en ||
    "";

  const extendedMaster = master as ISpecialist & {
    location?: { address?: string; lat?: number; lng?: number };
    city?: string;
    reviewsCount?: number;
    reviews?: unknown[];
    bayesianScore?: number;
    priceScore?: number;
    rankingScore?: number;
    isVerified?: boolean;
    verified?: boolean;
    portfolio?: unknown[];
    gallery?: unknown[];
    services?: unknown[];
  };

  const rawLocation =
    extendedMaster.location?.address || extendedMaster.city || "";
  const shortCity = rawLocation ? rawLocation.split(",")[0].trim() : "";

  const distanceKm = calculateDistanceKm(
    resolvedUserCoords,
    extendedMaster.location,
  );

  const ratingValue = Number(
    extendedMaster.bayesianScore ?? master.rating ?? 0,
  );
  const rankingPercent =
    typeof extendedMaster.rankingScore === "number"
      ? Math.round(extendedMaster.rankingScore * 100)
      : null;

  const reviewsCount =
    extendedMaster.reviewsCount ??
    (Array.isArray(extendedMaster.reviews)
      ? extendedMaster.reviews.length
      : undefined);

  const isVerified = Boolean(
    extendedMaster.isVerified || extendedMaster.verified,
  );

  const portfolioCount =
    extendedMaster.portfolio?.length || extendedMaster.gallery?.length || 0;
  const servicesCount = extendedMaster.services?.length || 0;

  const handleWatchlistClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!token) {
      onFetchError(t("Please log in"));
      return;
    }
    toggleFavorite(master._id);
  };

  return (
    <motion.article
      variants={{
        hidden: { opacity: 0, y: 24 },
        show: { opacity: 1, y: 0 },
      }}
      whileHover={{ y: -5 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="group relative h-full flex flex-col bg-white rounded-3xl border border-slate-200/90 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] hover:shadow-[0_18px_32px_-12px_rgba(37,99,235,0.14)] hover:border-blue-200 transition-all duration-300 overflow-hidden"
    >
      {/* Top Media Section */}
      <div className="relative h-56 w-full shrink-0 overflow-hidden bg-slate-100">
        <Link
          href={`/masters/${master._id}`}
          className="block relative w-full h-full focus:outline-none"
          aria-label={localizedName}
        >
          <Image
            src={master.imageUrl || defaultImage}
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            alt={localizedName}
            fill
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-slate-950/15" />
        </Link>

        {/* Top Bar: Availability & Exchange-style Watchlist Pill */}
        <div className="absolute top-3.5 inset-x-3.5 z-10 flex items-center justify-between gap-2 pointer-events-none">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/70 backdrop-blur-md border border-white/15 text-white text-[11px] font-semibold tracking-wide">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>{t.has("available") ? t("available") : "Available"}</span>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={handleWatchlistClick}
            className={`pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg backdrop-blur-md border text-[11px] font-bold tracking-wide uppercase transition-all duration-200 shadow-sm cursor-pointer ${
              active
                ? "bg-emerald-600/95 border-emerald-400/60 text-white shadow-emerald-950/20"
                : "bg-slate-950/65 hover:bg-slate-900/90 border-white/25 text-white/95 hover:border-white/50"
            }`}
          >
            {active ? (
              <>
                <Check size={12} strokeWidth={3} />
                <span>
                  {t.has("watchlist_saved")
                    ? t("watchlist_saved").replace(/^✓\s*/, "")
                    : "Saved"}
                </span>
              </>
            ) : (
              <>
                <Plus size={12} strokeWidth={2.75} />
                <span>
                  {t.has("watchlist_add")
                    ? t("watchlist_add").replace(/^\+\s*/, "")
                    : "Watchlist"}
                </span>
              </>
            )}
          </motion.button>
        </div>

        {/* Bottom Overlay: City & Dynamic Distance */}
        {(shortCity || distanceKm !== null) && (
          <div className="absolute bottom-3 left-3.5 right-3.5 z-10 flex items-center pointer-events-none">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/75 backdrop-blur-md border border-white/15 text-white text-xs font-medium max-w-full">
              {shortCity && (
                <>
                  <MapPin size={12} className="text-sky-400 shrink-0" />
                  <span className="truncate">{shortCity}</span>
                </>
              )}
              {distanceKm !== null && (
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 shrink-0 tabular-nums ${
                    shortCity ? "border-l border-white/20 pl-2" : ""
                  }`}
                >
                  <Navigation size={10} className="shrink-0" />
                  <span>
                    {coordsSource === "user" && t.has("km_from_you")
                      ? t("km_from_you", { distance: distanceKm })
                      : `~${distanceKm} ${t.has("km_short") ? t("km_short") : "km"}`}
                  </span>
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Content Section */}
      <div className="flex-1 flex flex-col p-5">
        {/* 1. Category (Top full-width row) */}
        <div className="min-h-[1.75rem] flex items-start">
          {localizedSpecialty && (
            <span className="inline-block px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 text-[11px] font-bold leading-snug">
              {localizedSpecialty}
            </span>
          )}
        </div>

        {/* 2. Star Rating & Ranking Score (Right-aligned below category) */}
        <div className="mt-2 flex items-center justify-between gap-2">
          {rankingPercent !== null ? (
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold tabular-nums"
              title={t("score_tooltip")}
            >
              {t("score_label", { score: rankingPercent })}
            </span>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-1">
            <div
              className="flex items-center gap-0.5"
              aria-label={t("rating_aria", { rating: ratingValue.toFixed(1) })}
            >
              {[1, 2, 3, 4, 5].map((starIndex) => {
                const isFull = ratingValue >= starIndex - 0.25;
                const isHalf = !isFull && ratingValue >= starIndex - 0.75;

                return (
                  <Star
                    key={starIndex}
                    size={13}
                    className={
                      isFull || isHalf
                        ? "fill-amber-400 text-amber-400"
                        : "fill-slate-100 text-slate-300"
                    }
                  />
                );
              })}
            </div>
            <span className="text-xs font-extrabold text-slate-900 ml-0.5 tabular-nums">
              {ratingValue > 0 ? ratingValue.toFixed(1) : "—"}
            </span>
            {typeof reviewsCount === "number" && (
              <span className="text-[11px] text-slate-400 font-medium tabular-nums">
                ({reviewsCount})
              </span>
            )}
          </div>
        </div>

        {/* 3. Name / Company Title (Lowered between rating and languages) */}
        <div className="mt-2 min-h-[3.25rem] flex items-start">
          <Link
            href={`/masters/${master._id}`}
            title={localizedName}
            className="group/title inline-flex items-start gap-1.5 w-full"
          >
            <h3 className="text-lg font-extrabold text-slate-900 group-hover/title:text-blue-600 transition-colors leading-snug line-clamp-2">
              {localizedName}
            </h3>
            {isVerified && (
              <ShieldCheck
                size={18}
                className="text-emerald-600 shrink-0 mt-1"
                aria-label={t("verified_specialist")}
              />
            )}
          </Link>
        </div>

        {/* 4. Languages (Emerald-to-Teal gradient style matching distance accent) */}
        {master.languages && master.languages.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span
              className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-xs shadow-emerald-600/20 shrink-0"
              title={
                t.has("languages_label") ? t("languages_label") : "Languages"
              }
            >
              <Globe size={13} />
            </span>
            {master.languages.map((lang) => (
              <span
                key={lang}
                className="px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-emerald-500/15 via-emerald-400/10 to-teal-500/15 text-emerald-800 border border-emerald-300/80 text-[11px] font-extrabold uppercase tracking-wider shadow-[0_1px_2px_rgba(16,185,129,0.08)]"
              >
                {lang}
              </span>
            ))}
          </div>
        )}

        {/* 5. Description (Fixed 2-line height for uniform grid alignment) */}
        <p className="mt-3 text-xs sm:text-sm text-slate-500 line-clamp-2 leading-relaxed min-h-[2.5rem]">
          {localizedDescription}
        </p>

        {/* 6. Portfolio & Price List Teasers */}
        {(portfolioCount > 0 || servicesCount > 0) && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {portfolioCount > 0 && (
              <Link
                href={`/masters/${master._id}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 hover:bg-sky-100 text-sky-700 text-[11px] font-semibold transition-colors"
              >
                <Images size={12} />
                <span>
                  {t.has("portfolio_count")
                    ? t("portfolio_count", { count: portfolioCount })
                    : `${portfolioCount} works`}
                </span>
              </Link>
            )}

            {servicesCount > 0 && (
              <Link
                href={`/masters/${master._id}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-semibold transition-colors"
              >
                <ListChecks size={12} />
                <span>
                  {t.has("services_count")
                    ? t("services_count", { count: servicesCount })
                    : `${servicesCount} services`}
                </span>
              </Link>
            )}
          </div>
        )}

        {/* Footer: Price & Action Button */}
        <div className="mt-auto pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
              {t("Price per hour")}
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-xs font-semibold text-slate-500">
                {t.has("from") ? t("from") : "from"}
              </span>
              <span className="text-xl font-black text-slate-900 tabular-nums tracking-tight">
                €{master.minOrder || 0}
              </span>
              <span className="text-xs font-medium text-slate-400">
                / {t.has("hour_short") ? t("hour_short") : "hr"}
              </span>
            </div>
          </div>

          <Link
            href={`/masters/${master._id}`}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold transition-all duration-200 active:scale-95 shadow-sm shadow-blue-600/20 hover:shadow-md hover:shadow-blue-600/30 cursor-pointer whitespace-nowrap"
          >
            <span>{t("more details")}</span>
            <ArrowUpRight
              size={15}
              className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </Link>
        </div>
      </div>
    </motion.article>
  );
}
