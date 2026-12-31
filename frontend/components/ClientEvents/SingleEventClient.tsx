"use client";

import { useState, useEffect, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { format } from "date-fns";
import { fromZonedTime, formatInTimeZone } from "date-fns-tz";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  MapPin,
  Ticket,
  ShieldCheck,
  Globe,
  Images,
  AlertCircle,
  Languages,
} from "lucide-react";

import { IActiveEvent } from "@/helper/types/activeEvent";
import BookingModal from "@/components/UI/BookingModal/BookingModal";
import { Link } from "@/navigation";
import Breadcrumbs from "../Breadcrumbs/Breadcrumbs";
import { getPublicActiveEventsById } from "@/helper/api/getPublicData";
import { parseLegacyDuration } from "@/helper/eventDuration";

function useEventStarted(startsAtUtc: string | null | undefined) {
  const startMs = startsAtUtc ? Date.parse(startsAtUtc) : NaN;

  const [started, setStarted] = useState(
    () => !Number.isFinite(startMs) || Date.now() >= startMs,
  );

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;

    function check() {
      const remaining = startMs - Date.now();

      if (!Number.isFinite(remaining) || remaining <= 0) {
        setStarted(true);
        return;
      }

      setStarted(false);
      timer = setTimeout(check, Math.min(remaining, 2_147_483_647));
    }

    check();
    return () => clearTimeout(timer);
  }, [startMs]);

  return started;
}

const emptySubscribe = () => () => {};
const getClientTimeZone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone;
const getServerTimeZone = () => null;

const SingleEventClient = ({
  initialEvent,
  id,
}: {
  initialEvent: IActiveEvent;
  id: string;
}) => {
  const [event, setEvent] = useState<IActiveEvent>(initialEvent);

  const [isModalOpen, setIsModalOpen] = useState(false);

  const locale = useLocale() as "uk" | "en" | "de" | "nl" | "pl";
  const t = useTranslations("events");

  const userTimeZone = useSyncExternalStore(
    emptySubscribe,
    getClientTimeZone,
    getServerTimeZone,
  );

  const eventTimeZone = event.timezone || "Europe/Amsterdam";
  const eventDateUTC = event.startsAtUtc
    ? new Date(event.startsAtUtc)
    : fromZonedTime(
        `${format(new Date(event.date), "yyyy-MM-dd")}T${event.time}:00`,
        eventTimeZone,
      );

  const amsterdamDateDisplay = formatInTimeZone(
    eventDateUTC,
    eventTimeZone,
    "dd MMMM yyyy",
  );
  const amsterdamTimeDisplay = formatInTimeZone(
    eventDateUTC,
    eventTimeZone,
    "HH:mm",
  );
  const userLocalTime = userTimeZone
    ? formatInTimeZone(eventDateUTC, userTimeZone, "dd.MM.yyyy HH:mm")
    : `${amsterdamDateDisplay} ${amsterdamTimeDisplay}`;
  const isDifferentTime =
    userTimeZone !== null &&
    formatInTimeZone(eventDateUTC, userTimeZone, "HH:mm") !==
      amsterdamTimeDisplay;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const isEventStarted = useEventStarted(
    Number.isFinite(eventDateUTC.getTime()) ? eventDateUTC.toISOString() : null,
  );

  const refreshEventData = async () => {
    try {
      const updatedEvent = await getPublicActiveEventsById(id);
      const nextEvent =
        updatedEvent && "data" in updatedEvent && updatedEvent.data
          ? updatedEvent.data
          : undefined;

      if (nextEvent) {
        setEvent(nextEvent);
      }
    } catch (error) {
      console.error("Failed to refresh event data:", error);
    }
  };

  if (!event || !event.parentEvent) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] px-8 py-12 text-center max-w-md w-full">
          <p className="text-base font-bold text-slate-700">
            {t("No event found")}
          </p>
          <Link
            href="/events"
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-all"
          >
            <ArrowLeft size={15} />
            <span>{t("Back")}</span>
          </Link>
        </div>
      </div>
    );
  }

  const {
    parentEvent,
    specialist,
    vacancies,
    seats,
    price,
    type,
    location,
    languages,
  } = event;

  const isSoldOut = vacancies <= 0;
  const isBookingClosed = event.canBook === false || isEventStarted;
  const isButtonDisabled = isSoldOut || isBookingClosed;
  const isLowSeats = !isSoldOut && vacancies < 5;
  const eventTitle = parentEvent.title[locale] || parentEvent.title.en;
  const eventDescription =
    parentEvent.description[locale] || parentEvent.description.en;
  const images = parentEvent.images || [];
  const eventLanguages =
    Array.isArray(languages) && languages.length > 0
      ? languages
          .filter(
            (l): l is string => typeof l === "string" && l.trim().length > 0,
          )
          .map((l) => l.trim().toUpperCase())
      : ["EN"];

  const durationMinutes =
    event.durationMinutes ??
    parentEvent.durationMinutes ??
    parseLegacyDuration(parentEvent.duration);

  return (
    <section className="min-h-screen bg-slate-50/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {/* Top Navigation & Breadcrumbs */}
        <div className="mb-6">
          <Breadcrumbs
            customLabels={{
              events: t("events"),
              [event._id]: eventTitle,
            }}
          />

          <Link
            href="/events"
            className="mt-3 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200/90 text-slate-700 hover:text-blue-600 hover:border-blue-200 text-sm font-bold transition-all shadow-xs"
          >
            <ArrowLeft size={16} />
            <span>{t("Back")}</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* LEFT COLUMN: Title -> About -> Presenter -> Gallery (bottom) */}
          <div className="lg:col-span-2 space-y-6">
            {/* 1. Header & About the Event */}
            <article className="bg-white rounded-3xl border border-slate-200/90 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 text-[11px] font-bold uppercase tracking-wider">
                  {type === "online" ? (
                    <>
                      <Globe size={12} />
                      <span>Online</span>
                    </>
                  ) : (
                    <>
                      <MapPin size={12} />
                      <span>{location?.city || "Offline"}</span>
                    </>
                  )}
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                    isSoldOut
                      ? "bg-slate-100 text-slate-500 border-slate-200"
                      : isLowSeats
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSoldOut
                        ? "bg-slate-400"
                        : isLowSeats
                          ? "bg-rose-500 animate-pulse"
                          : "bg-emerald-500 animate-pulse"
                    }`}
                  />
                  <span>
                    {isSoldOut ? t("No seats") : `${vacancies} ${t("tickets")}`}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200/80 text-[11px] font-bold uppercase tracking-wider">
                    <Languages size={12} className="shrink-0" />
                    <span>{eventLanguages.join(", ")}</span>
                  </span>
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 leading-tight">
                {eventTitle}
              </h1>

              <div className="mt-6 pt-6 border-t border-slate-100">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-3">
                  {t("About the event")}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">
                  {eventDescription}
                </p>
              </div>
            </article>

            {/* 2. The Presenter */}
            {specialist && (
              <section className="bg-white rounded-3xl border border-slate-200/90 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] p-6 sm:p-8">
                <p className="text-xs font-extrabold uppercase tracking-wider text-blue-600 mb-4">
                  {t("The presenter")}
                </p>

                <div className="flex flex-col sm:flex-row gap-6 items-start">
                  <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200/80 shadow-xs">
                    <Image
                      src={specialist.imageUrl || "/placeholder-avatar.jpg"}
                      sizes="(max-width: 640px) 96px, 112px"
                      alt={
                        specialist.name?.[locale] ||
                        specialist.name?.en ||
                        "Specialist"
                      }
                      fill
                      className="object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <h3 className="text-xl font-extrabold text-slate-900">
                        {specialist.name?.[locale] || specialist.name?.en}
                      </h3>
                      <ShieldCheck
                        size={18}
                        className="text-emerald-600 shrink-0"
                        aria-label="Verified specialist"
                      />
                    </div>

                    {specialist.specialty?.[locale] && (
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200/80 text-[11px] font-bold mb-3">
                        {specialist.specialty[locale]}
                      </span>
                    )}

                    {specialist.description?.[locale] && (
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {specialist.description[locale]}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* 3. Gallery / Work Examples (Moved to bottom) */}
            {images.length > 0 && (
              <section className="bg-white rounded-3xl border border-slate-200/90 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] p-6 sm:p-8">
                <div className="flex items-center justify-between gap-2 mb-5">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
                      <Images size={16} />
                    </span>
                    <h2 className="text-sm font-extrabold text-slate-900">
                      {eventTitle}
                    </h2>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 text-xs font-bold tabular-nums">
                    {images.length}
                  </span>
                </div>

                <div
                  className={`grid gap-4 ${
                    images.length === 1
                      ? "grid-cols-1"
                      : "grid-cols-1 sm:grid-cols-2"
                  }`}
                >
                  {images.map((img: string, idx: number) => (
                    <div
                      key={`${img}-${idx}`}
                      className={`group relative w-full rounded-2xl overflow-hidden bg-slate-100 border border-slate-200/80 ${
                        idx === 0 && images.length > 2
                          ? "sm:col-span-2 h-72 sm:h-96"
                          : images.length === 1
                            ? "h-72 sm:h-[420px]"
                            : "h-60 sm:h-72"
                      }`}
                    >
                      <Image
                        src={img}
                        alt={`${eventTitle} ${idx + 1}`}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 66vw, 800px"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                        priority={idx === 0}
                      />
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* RIGHT COLUMN: Sticky Booking Card */}
          <aside className="lg:col-span-1 lg:self-stretch">
            <div className="lg:sticky lg:top-24 bg-white rounded-3xl border border-slate-200/90 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.12)] overflow-hidden">
              {/* Price Header */}
              <div className="p-6 sm:p-7 bg-gradient-to-b from-slate-50/90 to-white border-b border-slate-100">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  {t("Cost of participation")}
                </p>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-4xl font-black text-slate-900 tabular-nums tracking-tight">
                    €{price}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    / {t("person")}
                  </span>
                </div>
              </div>

              {/* Event Metadata Rows */}
              <div className="p-6 sm:p-7 space-y-5">
                {/* Date */}
                <div className="flex items-start gap-3.5">
                  <span className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
                    <CalendarDays size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {t("Date")}
                    </p>
                    <p className="text-sm font-bold text-slate-900 mt-0.5 tabular-nums">
                      {amsterdamDateDisplay}
                    </p>
                  </div>
                </div>

                {/* Time & Duration */}
                <div className="flex items-start gap-3.5">
                  <span className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
                    <Clock size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {t("Time and Duration")}
                    </p>
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mt-0.5">
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {amsterdamTimeDisplay}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {eventTimeZone}
                      </span>
                    </div>

                    {isDifferentTime && (
                      <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200/80 rounded-lg text-[11px] font-semibold tabular-nums">
                        ≈ {userLocalTime} ({t("Your local time")})
                      </div>
                    )}

                    {durationMinutes != null && (
                      <p className="text-xs font-medium text-slate-500 mt-1 tabular-nums">
                        {durationMinutes} {t("min")}
                      </p>
                    )}
                  </div>
                </div>

                {/* Location */}
                <div className="flex items-start gap-3.5">
                  <span className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
                    {type === "online" ? (
                      <Globe size={18} />
                    ) : (
                      <MapPin size={18} />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {t("Location")}
                    </p>
                    <p className="text-sm font-bold text-slate-900 mt-0.5 leading-snug">
                      {type === "online"
                        ? "Online Stream"
                        : [location?.city, location?.address]
                            .filter(Boolean)
                            .join(", ")}
                    </p>
                  </div>
                </div>
                {/* Event Language */}
                <div className="flex items-start gap-3.5">
                  <span className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 border border-teal-100 flex items-center justify-center shrink-0">
                    <Languages size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {t.has("languages_label")
                        ? t("languages_label")
                        : "Language"}
                    </p>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {eventLanguages.map((lang) => (
                        <span
                          key={lang}
                          className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200/80 text-[11px] font-extrabold uppercase tracking-wider"
                        >
                          {lang}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                {/* Free Places */}
                <div className="flex items-start gap-3.5">
                  <span
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                      isLowSeats || isSoldOut
                        ? "bg-rose-50 text-rose-600 border-rose-100"
                        : "bg-slate-100 text-slate-600 border-slate-200/80"
                    }`}
                  >
                    {isLowSeats ? (
                      <AlertCircle size={18} />
                    ) : (
                      <Ticket size={18} />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {t("Free places")}
                    </p>
                    <p className="text-sm font-bold mt-0.5 tabular-nums">
                      <span
                        className={
                          isSoldOut
                            ? "text-slate-400"
                            : isLowSeats
                              ? "text-rose-600"
                              : "text-slate-900"
                        }
                      >
                        {vacancies} {t("tickets")}
                      </span>
                      <span className="text-xs font-medium text-slate-400 ml-1.5">
                        / {seats}
                      </span>
                    </p>
                  </div>
                </div>

                {/* CTA Button */}
                <div className="pt-2">
                  <button
                    type="button"
                    disabled={isButtonDisabled}
                    onClick={() => setIsModalOpen(true)}
                    className={`w-full py-3.5 px-6 rounded-xl font-bold text-sm transition-all duration-200 ${
                      isButtonDisabled
                        ? "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
                        : "bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20 hover:shadow-lg hover:shadow-blue-600/30 active:scale-[0.98] cursor-pointer"
                    }`}
                  >
                    {isSoldOut
                      ? t("No seats")
                      : isBookingClosed
                        ? t.has("Booking closed")
                          ? t("Booking closed")
                          : "Booking closed"
                        : t("Book")}
                  </button>

                  <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-400">
                    <ShieldCheck size={14} className="text-emerald-600" />
                    <span>{t("Safe Booking Guarantee")}</span>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Booking Modal */}
      {event && (
        <BookingModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccessBooking={refreshEventData}
          eventData={{
            eventId: parentEvent._id,
            activeEventId: event._id,
            price,
            title: eventTitle,
          }}
        />
      )}
    </section>
  );
};

export default SingleEventClient;
