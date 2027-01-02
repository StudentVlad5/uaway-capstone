"use client";

import { useState, useMemo, useEffect } from "react";
import { isSameDay, isSameWeek, isSameMonth, parseISO, format } from "date-fns";
import Image from "next/image";
import { IActiveEvent } from "@/helper/types/activeEvent";
import { Link } from "@/navigation";
import { useLocale, useTranslations } from "next-intl";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  CalendarDays,
  Clock,
  Globe,
  MapPin,
  Wifi,
} from "lucide-react";
import EventsFilter, {
  DEFAULT_EVENTS_FILTERS,
  IEventsFilterState,
} from "./EventsFilter";
import { getCategories } from "@/helper/api/viewNewsCategoriesData";
import Cookies from "js-cookie";
import { ICategory } from "@/helper/types/category";
import { getEventDateKey } from "@/helper/eventDateKey";

type ActiveEventWithExtras = IActiveEvent & {
  type?: string;
  language?: string | string[];
  languages?: string[];
  location?: {
    city?: string;
    address?: string;
  };
  parentEvent: IActiveEvent["parentEvent"] & {
    category?:
      | string
      | { _id?: string; title?: Record<string, string> }
      | Record<string, string>;
    duration?: string | number;
    language?: string | string[];
    languages?: string[];
  };
};

type IndexedActiveEvent = ActiveEventWithExtras & {
  calendarDate: Date;
};

// Resolve category ID or object into a localized display label
const isObjectId = (val: string) => /^[a-f\d]{24}$/i.test(val);

const getCategoryLabel = (
  category: ActiveEventWithExtras["parentEvent"]["category"],
  categoriesMap: Map<string, string>,
  locale: string,
): string => {
  if (!category) return "";
  if (typeof category === "string") {
    const resolved = categoriesMap.get(category);
    if (resolved) return resolved;
    return isObjectId(category) ? "" : category;
  }
  if ("_id" in category && category._id && categoriesMap.has(category._id)) {
    return categoriesMap.get(category._id) || "";
  }
  if (
    "title" in category &&
    category.title &&
    typeof category.title === "object"
  ) {
    return (
      category.title[locale] || category.title.uk || category.title.en || ""
    );
  }
  const localized = category as Record<string, string>;
  return localized[locale] || localized.uk || localized.en || "";
};

// Extract teaching language(s), falling back to ["EN"] when not specified
const getEventLanguages = (event: ActiveEventWithExtras): string[] => {
  const raw: unknown =
    event.languages ??
    event.language ??
    event.parentEvent?.languages ??
    event.parentEvent?.language;

  if (Array.isArray(raw)) {
    const cleaned = raw
      .filter(
        (item): item is string =>
          typeof item === "string" && item.trim().length > 0,
      )
      .map((l) => l.trim().toUpperCase());
    return cleaned.length > 0 ? cleaned : ["EN"];
  }

  if (typeof raw === "string" && raw.trim().length > 0) {
    return [raw.trim().toUpperCase()];
  }

  return ["EN"];
};

const ActiveEvents = ({
  events,
  selectedDate,
  isLoading,
  hasError,
}: {
  events: IActiveEvent[];
  selectedDate: Date;
  isLoading: boolean;
  hasError: boolean;
}) => {
  const [filterType, setFilterType] = useState<"day" | "week" | "month">(
    "month",
  );
  const [appliedFilters, setAppliedFilters] = useState<IEventsFilterState>(
    DEFAULT_EVENTS_FILTERS,
  );
  const [categoriesList, setCategoriesList] = useState<ICategory[]>([]);

  const t = useTranslations("events");
  const locale = useLocale();

  // Pre-compute timezone-aware calendarDate once per event
  const indexedEvents = useMemo<IndexedActiveEvent[]>(
    () =>
      (events as ActiveEventWithExtras[]).map((event) => ({
        ...event,
        calendarDate: parseISO(getEventDateKey(event)),
      })),
    [events],
  );

  // Fetch service categories to map category IDs to localized names
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const accessToken = Cookies.get("accessToken") || "";
        const data = await getCategories<ICategory[] | { data?: ICategory[] }>(
          accessToken,
        );
        setCategoriesList(Array.isArray(data) ? data : data?.data || []);
      } catch (error) {
        console.error("Failed to fetch categories:", error);
      }
    };
    fetchCategories();
  }, []);

  // Lookup map: categoryId -> localized name
  const categoriesMap = useMemo(() => {
    const map = new Map<string, string>();
    categoriesList.forEach((cat) => {
      const label = cat.title?.[locale] || cat.title?.uk || cat.title?.en || "";
      if (cat._id && label) {
        map.set(cat._id, label);
      }
    });
    return map;
  }, [categoriesList, locale]);

  // Build unique category (specialty) options for EventsFilter MultiSelect
  const categoryOptions = useMemo(() => {
    const unique = new Set<string>();
    indexedEvents.forEach((event) => {
      const label = getCategoryLabel(
        event.parentEvent?.category,
        categoriesMap,
        locale,
      );
      if (label) unique.add(label);
    });
    return Array.from(unique)
      .sort((a, b) => a.localeCompare(b, locale))
      .map((label) => ({ id: label, label }));
  }, [indexedEvents, categoriesMap, locale]);

  // Filter events by selected date period, categories, and search query
  const filteredEvents = useMemo(() => {
    const query = appliedFilters.search.trim().toLowerCase();

    return indexedEvents.filter((event) => {
      const eventDate = event.calendarDate;

      let matchesDate = false;
      if (filterType === "day")
        matchesDate = isSameDay(eventDate, selectedDate);
      if (filterType === "week")
        matchesDate = isSameWeek(eventDate, selectedDate, { weekStartsOn: 1 });
      if (filterType === "month")
        matchesDate = isSameMonth(eventDate, selectedDate);
      if (!matchesDate) return false;

      if (appliedFilters.categories.length > 0) {
        const categoryLabel = getCategoryLabel(
          event.parentEvent?.category,
          categoriesMap,
          locale,
        );
        if (!appliedFilters.categories.includes(categoryLabel)) return false;
      }

      if (query) {
        const title = (
          event.parentEvent?.title?.[locale] ||
          event.parentEvent?.title?.uk ||
          event.parentEvent?.title?.en ||
          ""
        ).toLowerCase();
        const desc = (
          event.parentEvent?.description?.[locale] ||
          event.parentEvent?.description?.uk ||
          event.parentEvent?.description?.en ||
          ""
        ).toLowerCase();
        const categoryLabel = getCategoryLabel(
          event.parentEvent?.category,
          categoriesMap,
          locale,
        ).toLowerCase();

        return (
          title.includes(query) ||
          desc.includes(query) ||
          categoryLabel.includes(query)
        );
      }

      return true;
    });
  }, [
    indexedEvents,
    selectedDate,
    filterType,
    appliedFilters,
    categoriesMap,
    locale,
  ]);

  const hasActiveFilters =
    appliedFilters.categories.length > 0 ||
    appliedFilters.search.trim().length > 0;

  const resetFilters = () => setAppliedFilters(DEFAULT_EVENTS_FILTERS);

  return (
    <div>
      {/* Period switcher bar + results counter */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div className="inline-flex p-1 bg-gray-100 rounded-xl">
          {(["day", "week", "month"] as const).map((type) => (
            <button
              type="button"
              key={type}
              onClick={() => setFilterType(type)}
              className={`px-6 py-2 text-sm font-medium rounded-lg transition-all cursor-pointer hover:bg-nl-blue hover:text-white
                ${
                  filterType === type
                    ? "bg-white text-black shadow-sm"
                    : "text-gray-500 hover:text-gray-700"
                }
              `}
            >
              {type === "day"
                ? t("day")
                : type === "week"
                  ? t("week")
                  : t("month")}
            </button>
          ))}
        </div>

        <div className="text-sm text-gray-500 font-medium">
          {t("Found")}: {filteredEvents.length}
        </div>
      </div>

      {/* Collapsible search & category filter matching MastersFilter */}
      <EventsFilter
        initialFilters={appliedFilters}
        categoryOptions={categoryOptions}
        onApply={setAppliedFilters}
        onReset={resetFilters}
      />

      {/* Event cards grid matching MasterCard template */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredEvents.map((event) => {
          const categoryLabel = getCategoryLabel(
            event.parentEvent?.category,
            categoriesMap,
            locale,
          );
          const title =
            event.parentEvent?.title?.[locale] ||
            event.parentEvent?.title?.uk ||
            event.parentEvent?.title?.en ||
            "";
          const description =
            event.parentEvent?.description?.[locale] ||
            event.parentEvent?.description?.uk ||
            event.parentEvent?.description?.en ||
            "";

          const isOnline =
            event.type === "online" ||
            (!event.location?.city && !event.location?.address);
          const locationText = isOnline
            ? "Online"
            : [event.location?.city, event.location?.address]
                .filter(Boolean)
                .join(", ");

          const languages = getEventLanguages(event);

          return (
            <motion.article
              key={event._id}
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
                  href={`/events/${event._id}`}
                  className="block relative w-full h-full focus:outline-none"
                  aria-label={title || "Event cover"}
                >
                  <Image
                    src={
                      event.parentEvent?.images?.[0] || "/placeholder-event.jpg"
                    }
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    alt={title || "Event cover"}
                    fill
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-slate-950/15" />
                </Link>

                {/* Top Bar: Event Date & Time Pill (Blue accent) */}
                <div className="absolute top-3.5 inset-x-3.5 z-10 flex items-center justify-between gap-2 pointer-events-none">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-600/90 backdrop-blur-md border border-blue-300/40 text-white text-[11px] font-semibold tracking-wide shadow-sm">
                    <CalendarDays size={12} className="shrink-0" />
                    <span>{format(event.calendarDate, "dd MMM yyyy")}</span>
                  </div>

                  <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600/90 backdrop-blur-md border border-blue-300/40 text-white text-[11px] font-bold tracking-wide shadow-sm tabular-nums">
                    <Clock size={12} className="shrink-0" />
                    <span>{event.time}</span>
                  </div>
                </div>

                {/* Bottom Overlay: Online / Location Pill (Green accent) */}
                <div className="absolute bottom-3 left-3.5 right-3.5 z-10 flex items-center pointer-events-none">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600/90 backdrop-blur-md border border-emerald-300/40 text-white text-xs font-semibold max-w-full shadow-sm">
                    {isOnline ? (
                      <Wifi size={12} className="text-emerald-100 shrink-0" />
                    ) : (
                      <MapPin size={12} className="text-emerald-100 shrink-0" />
                    )}
                    <span className="truncate">{locationText}</span>
                  </div>
                </div>
              </div>

              {/* Content Section */}
              <div className="flex-1 flex flex-col p-5">
                {/* 1. Category (Top full-width row, resolved from ID) */}
                <div className="min-h-[1.75rem] flex items-start">
                  {categoryLabel && (
                    <span className="inline-block px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 text-[11px] font-bold leading-snug">
                      {categoryLabel}
                    </span>
                  )}
                </div>

                {/* 2. Event Title */}
                <div className="mt-2 min-h-[3.25rem] flex items-start">
                  <Link
                    href={`/events/${event._id}`}
                    title={title}
                    className="group/title inline-flex items-start gap-1.5 w-full"
                  >
                    <h3 className="text-lg font-extrabold text-slate-900 group-hover/title:text-blue-600 transition-colors leading-snug line-clamp-2">
                      {title}
                    </h3>
                  </Link>
                </div>

                {/* 3. Teaching Language(s) (Emerald-to-Teal style matching MasterCard) */}
                {languages.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span
                      className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-xs shadow-emerald-600/20 shrink-0"
                      title={
                        t.has("languages_label")
                          ? t("languages_label")
                          : "Language"
                      }
                    >
                      <Globe size={13} />
                    </span>
                    {languages.map((lang) => (
                      <span
                        key={lang}
                        className="px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-emerald-500/15 via-emerald-400/10 to-teal-500/15 text-emerald-800 border border-emerald-300/80 text-[11px] font-extrabold uppercase tracking-wider shadow-[0_1px_2px_rgba(16,185,129,0.08)]"
                      >
                        {lang}
                      </span>
                    ))}
                  </div>
                )}

                {/* 4. Time & Location inline highlights (blue for time, green for online/place) */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100 text-[11px] font-semibold tabular-nums">
                    <Clock size={12} />
                    <span>{event.time}</span>
                  </span>

                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-100 text-[11px] font-semibold">
                    {isOnline ? <Wifi size={12} /> : <MapPin size={12} />}
                    <span className="truncate max-w-[180px]">
                      {locationText}
                    </span>
                  </span>
                </div>

                {/* 5. Description (Fixed 2-line height for uniform grid alignment) */}
                <p className="mt-3 text-xs sm:text-sm text-slate-500 line-clamp-2 leading-relaxed min-h-[2.5rem]">
                  {description}
                </p>

                {/* Footer: Price & Action Button matching MasterCard */}
                <div className="mt-auto pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div className="flex flex-col">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                      {t.has("price") ? t("price") : "Price"}
                    </span>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      <span className="text-xl font-black text-slate-900 tabular-nums tracking-tight">
                        {event.price > 0 ? `€${event.price}` : "Free"}
                      </span>
                    </div>
                  </div>

                  <Link
                    href={`/events/${event._id}`}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold transition-all duration-200 active:scale-95 shadow-sm shadow-blue-600/20 hover:shadow-md hover:shadow-blue-600/30 cursor-pointer whitespace-nowrap"
                  >
                    <span>{t("More details")}</span>
                    <ArrowUpRight
                      size={15}
                      className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    />
                  </Link>
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>

      {isLoading && !hasError && filteredEvents.length === 0 && (
        <div className="text-center py-20 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200">
          <p className="text-slate-400 mb-3">
            {t("There are no events scheduled for the selected period")}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 hover:border-blue-600 hover:text-blue-600 transition cursor-pointer"
            >
              {t("reset_filters")}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default ActiveEvents;
