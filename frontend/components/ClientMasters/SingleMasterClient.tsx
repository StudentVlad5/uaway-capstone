"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import {
  Languages,
  MapPin,
  Euro,
  ArrowLeft,
  BookOpen,
  Star,
  ShieldCheck,
  Building2,
  ClipboardCheck,
  CalendarPlus,
  MessageSquareQuote,
} from "lucide-react";
import { Link } from "@/navigation";
import defaultImage from "@/public/images/no-photo-available-icon.jpg";
import { useEffect, useState } from "react";
import { ISpecialist } from "@/helper/types/specialist.js";
import { useLocale, useTranslations } from "next-intl";
import { Lang } from "@/helper/types/common";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import Breadcrumbs from "../Breadcrumbs/Breadcrumbs";
import ServiceOrderModal from "../ServiceRequest/ServiceOrderModal";
import { getSpecialistReviews } from "@/helper/api/serviceRequestApi";
import { trackRecentSpecialist } from "@/lib/Utils/specialistMetrics";

interface ReviewItem {
  id: string;
  taskTitle: string;
  rating: number;
  comment: string;
  createdAt: string;
  authorName: string;
}

// Extended local type to safely read newly added backend fields without breaking existing ISpecialist
type ExtendedSpecialist = ISpecialist & {
  specialistCode?: string;
  entityType?: "individual" | "company";
  reviewsCount?: number;
  bayesianScore?: number;
  priceScore?: number;
  rankingScore?: number;
  availability?: {
    status?: "available" | "busy" | "vacation" | "offline";
  };
  performanceMetrics?: {
    completedOrders?: number;
    isVerifiedDocuments?: boolean;
  };
  companyDetails?: {
    legalName?: string;
    teamSize?: number;
  };
};

export default function SingleMasterClient({
  initialMaster,
}: {
  initialMaster: ExtendedSpecialist;
}) {
  const master = initialMaster;
  const locale = useLocale() as Lang;
  const t = useTranslations("specialists");

  const masterName =
    initialMaster.name?.[locale] ||
    initialMaster.name?.uk ||
    initialMaster.name?.en ||
    t("specialist_default");

  const [index, setIndex] = useState(-1);
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const slides = master?.portfolio?.map((src) => ({ src })) || [];

  useEffect(() => {
    if (master?._id) {
      trackRecentSpecialist({
        _id: master._id,
        name: master.name,
        specialty: master.specialty,
        imageUrl: master.imageUrl,
      });
    }
  }, [master._id, master.imageUrl, master.name, master.specialty]);

  useEffect(() => {
    let active = true;
    getSpecialistReviews(master._id)
      .then((data) => {
        if (active && Array.isArray(data.reviews)) {
          setReviews(data.reviews);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [master._id]);

  const effectiveRating = Number(master.bayesianScore ?? master.rating ?? 0);
  const ratingValue = effectiveRating > 0 ? effectiveRating.toFixed(1) : "—";
  const rankingPercent =
    typeof master.rankingScore === "number"
      ? Math.round(master.rankingScore * 100)
      : null;

  const totalRatingsCount = master.reviewsCount ?? reviews.length;
  const writtenReviewsCount = reviews.length;
  const hasRatingsWithoutText = totalRatingsCount > writtenReviewsCount;
  const completedOrders = master.performanceMetrics?.completedOrders ?? 0;
  const isAvailable =
    (master.availability?.status || "available") === "available";

  return (
    <div className="min-h-screen bg-white pb-20 text-slate-900 mt-15">
      <div className="max-w-6xl mx-auto p-4 lg:p-8">
        <Breadcrumbs
          customLabels={{
            masters: t("Our specialists"),
            [initialMaster._id]: masterName,
          }}
        />
        <Link
          href="/masters"
          className="flex items-center gap-2 text-nl-blue font-semibold hover:underline mb-8 transition-all w-fit"
        >
          <ArrowLeft size={20} />
          <span>{t("Back to the masters")}</span>
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* LEFT COLUMN */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="lg:col-span-4 space-y-6"
          >
            <div className="relative h-[460px] w-full rounded-[40px] overflow-hidden shadow-2xl ring-4 ring-gray-50">
              <Image
                src={master.imageUrl || defaultImage}
                alt={masterName}
                fill
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 1200px"
                priority
                className="object-cover"
              />

              {/* Availability badge */}
              <div className="absolute top-4 left-4">
                <span
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-black uppercase tracking-wider shadow-md ${
                    isAvailable
                      ? "bg-emerald-600 text-white"
                      : "bg-amber-500 text-white"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isAvailable ? "bg-white animate-pulse" : "bg-amber-100"
                    }`}
                  />
                  {isAvailable ? t("available") : t("busy")}
                </span>
              </div>
            </div>

            {/* Primary Order CTA Button */}
            <button
              type="button"
              onClick={() => setIsOrderModalOpen(true)}
              className="w-full py-4 px-6 bg-nl-red text-white rounded-3xl font-black text-lg uppercase tracking-wide shadow-xl shadow-nl-red/25 hover:scale-[1.02] active:scale-[0.99] transition flex items-center justify-center gap-3 cursor-pointer"
            >
              <CalendarPlus size={24} />
              <span>{t("Order")}</span>
            </button>

            <div className="bg-ua-blue/5 rounded-3xl p-6 border border-ua-blue/10 space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-ua-blue text-white rounded-2xl flex items-center justify-center shadow-lg shadow-ua-blue/20 flex-shrink-0">
                  <MapPin size={24} />
                </div>
                <div>
                  <p className="text-sm font-bold text-ua-blue uppercase tracking-tight">
                    {t("Location")}
                  </p>
                  <p className="text-lg font-extrabold text-slate-900">
                    {master.location?.address || t("No address specified")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-nl-red text-white rounded-2xl flex items-center justify-center shadow-lg shadow-nl-red/20 flex-shrink-0">
                  <Euro size={24} />
                </div>
                <div>
                  <p className="text-sm font-bold text-nl-red uppercase tracking-tight">
                    {t("Order")}
                  </p>
                  <p className="text-lg font-extrabold text-slate-900">
                    {master.minOrder
                      ? `${t("From")} ${master.minOrder}€`
                      : t("The price is negotiable")}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* RIGHT COLUMN */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-8 space-y-8"
          >
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="bg-nl-red text-white px-5 py-1.5 rounded-full text-sm font-black uppercase tracking-widest shadow-md">
                  {master.specialty?.[locale] || master.specialty?.uk}
                </span>

                {master.entityType === "company" && (
                  <span className="inline-flex items-center gap-1.5 bg-slate-900 text-white px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider">
                    <Building2 size={14} />
                    {t("company_badge")}
                    {master.companyDetails?.teamSize
                      ? ` (${master.companyDetails.teamSize})`
                      : ""}
                  </span>
                )}

                {master.specialistCode && (
                  <span className="bg-slate-100 text-slate-600 px-3.5 py-1.5 rounded-full text-xs font-mono font-bold">
                    {master.specialistCode}
                  </span>
                )}
              </div>

              <h1 className="text-4xl md:text-6xl font-black text-nl-blue mt-5 leading-tight">
                {masterName}
              </h1>

              {/* Rating & Trust Summary Bar */}
              <div className="flex flex-wrap items-center gap-4 mt-5">
                <div className="inline-flex items-center gap-2 bg-amber-50 border border-amber-200 px-4 py-2 rounded-2xl">
                  <Star size={20} className="text-amber-500 fill-amber-500" />
                  <span className="text-lg font-black text-slate-900 tabular-nums">
                    {ratingValue}
                  </span>
                  <span className="text-sm text-slate-500 font-semibold tabular-nums">
                    ({totalRatingsCount})
                  </span>
                </div>

                {rankingPercent !== null && (
                  <div
                    className="inline-flex items-center gap-1.5 bg-slate-100 border border-slate-200 px-4 py-2 rounded-2xl text-sm font-bold text-slate-700 tabular-nums"
                    title={t("score_tooltip")}
                  >
                    <span>{t("score_label", { score: rankingPercent })}</span>
                  </div>
                )}

                <div className="inline-flex items-center gap-2 bg-slate-50 border border-slate-200 px-4 py-2 rounded-2xl text-sm font-bold text-slate-700">
                  <ClipboardCheck size={18} className="text-ua-blue" />
                  <span>
                    {t("completed_orders", { count: completedOrders })}
                  </span>
                </div>

                {master.performanceMetrics?.isVerifiedDocuments && (
                  <div className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-2xl text-sm font-bold text-emerald-700">
                    <ShieldCheck size={18} />
                    <span>{t("verified_short")}</span>
                  </div>
                )}
              </div>

              {master.education &&
                (master.education[locale] || master.education.uk) && (
                  <div className="inline-flex items-center gap-3 bg-white/50 backdrop-blur-sm border border-slate-200 p-4 rounded-2xl mt-6 shadow-sm">
                    <span className="flex-shrink-0 w-10 h-10 bg-nl-blue/10 text-nl-blue rounded-full flex items-center justify-center">
                      <BookOpen size={20} />
                    </span>
                    <div className="flex flex-col">
                      <span className="text-[10px] uppercase font-black text-slate-400 tracking-wider">
                        {t("Academic Background")}
                      </span>
                      <h3 className="text-base md:text-lg font-bold text-slate-700">
                        {master.education[locale] || master.education.uk}
                      </h3>
                    </div>
                  </div>
                )}
            </div>

            {master.description && (
              <div className="bg-gray-50 p-8 rounded-4xl border-l-8 border-ua-blue">
                <p className="text-xl font-medium text-slate-800 leading-relaxed italic">
                  {master.description[locale] || master.description.uk}
                </p>
              </div>
            )}

            {/* Languages & Protected Contact Notice */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex flex-col gap-3 p-6 bg-white rounded-3xl shadow-sm border-2 border-gray-100">
                <div className="flex items-center gap-2 text-nl-blue mb-1">
                  <Languages size={20} />
                  <span className="font-black uppercase text-xs tracking-widest text-slate-900">
                    {t("Languages")}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {master.languages?.map((l) => (
                    <span
                      key={l}
                      className="bg-nl-blue text-white px-4 py-2 rounded-xl text-sm font-bold uppercase"
                    >
                      {l}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-between p-6 bg-slate-50 rounded-3xl border-2 border-slate-100">
                <p className="text-sm font-semibold text-slate-600 leading-relaxed">
                  {t("contacts_privacy_notice")}
                </p>
                <button
                  type="button"
                  onClick={() => setIsOrderModalOpen(true)}
                  className="mt-4 py-3 px-5 bg-ua-blue text-white rounded-2xl font-bold text-sm hover:opacity-95 transition w-fit cursor-pointer"
                >
                  {t("Order")}
                </button>
              </div>
            </div>

            {/* PORTFOLIO SECTION */}
            {master?.portfolio && master.portfolio.length > 0 && (
              <div className="mt-12 space-y-6">
                <div className="flex items-center justify-between">
                  <h4 className="text-3xl font-black text-slate-900 uppercase tracking-tight">
                    {t("My works")}
                  </h4>
                  <span className="text-slate-400 font-medium">
                    {master.portfolio.length} {t("Foto")}
                  </span>
                </div>

                <Swiper
                  modules={[Navigation, Pagination]}
                  spaceBetween={20}
                  slidesPerView={1.2}
                  navigation
                  pagination={{ clickable: true }}
                  breakpoints={{
                    640: { slidesPerView: 2.2 },
                    1024: { slidesPerView: 3 },
                  }}
                  className="pb-12"
                >
                  {master.portfolio.map((url, idx) => (
                    <SwiperSlide key={idx}>
                      <motion.div
                        whileHover={{ y: -5 }}
                        onClick={() => setIndex(idx)}
                        className="relative h-72 rounded-4xl overflow-hidden cursor-zoom-in shadow-lg border-4 border-white"
                      >
                        <Image
                          src={url}
                          alt={t("portfolio_image_alt", { index: idx + 1 })}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          priority
                          className="object-cover transition-transform duration-500 hover:scale-110"
                        />
                      </motion.div>
                    </SwiperSlide>
                  ))}
                </Swiper>

                <Lightbox
                  index={index}
                  open={index >= 0}
                  close={() => setIndex(-1)}
                  slides={slides}
                  plugins={[Zoom]}
                  zoom={{
                    maxZoomPixelRatio: 3,
                    zoomInMultiplier: 2,
                    doubleTapDelay: 300,
                  }}
                  carousel={{
                    padding: "0px",
                  }}
                />
              </div>
            )}

            {/* CLIENT REVIEWS SECTION */}
            <div className="mt-12 pt-8 border-t border-slate-200 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-2xl md:text-3xl font-black text-slate-900 uppercase tracking-tight flex items-center gap-3">
                    <MessageSquareQuote size={28} className="text-ua-blue" />
                    <span>
                      {t("reviews_heading", { count: writtenReviewsCount })}
                    </span>
                  </h4>
                  {hasRatingsWithoutText && (
                    <p className="text-xs font-semibold text-slate-500 mt-1">
                      {t("reviews_summary", {
                        total: totalRatingsCount,
                        written: writtenReviewsCount,
                      })}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-amber-500 font-black text-xl tabular-nums">
                  <Star size={22} className="fill-amber-500" />
                  <span>
                    {effectiveRating > 0 ? `${ratingValue} / 5.0` : "—"}
                  </span>
                </div>
              </div>

              {reviews.length === 0 ? (
                <div className="bg-slate-50 rounded-3xl p-6 text-slate-500 text-sm font-medium border border-slate-100">
                  {t("no_reviews_yet")}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-5 bg-white rounded-3xl border border-slate-200 shadow-sm space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 text-sm">
                          {rev.authorName}
                        </span>
                        <div className="flex items-center gap-1 text-amber-500 font-bold text-sm">
                          <Star size={14} className="fill-amber-500" />
                          <span>{rev.rating}</span>
                        </div>
                      </div>
                      <p className="text-xs font-semibold text-ua-blue">
                        {rev.taskTitle}
                      </p>
                      {rev.comment && (
                        <p className="text-sm text-slate-600 leading-relaxed">
                          {rev.comment}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Service Order Modal */}
      <ServiceOrderModal
        isOpen={isOrderModalOpen}
        onClose={() => setIsOrderModalOpen(false)}
        specialist={master}
        specialistName={masterName}
        locale={locale}
      />
    </div>
  );
}
