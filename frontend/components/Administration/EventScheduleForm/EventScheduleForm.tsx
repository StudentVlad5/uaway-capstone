"use client";

import React, { useMemo, useState } from "react";
import { Loader2, Repeat, CalendarDays, MapPin, Globe } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/UI/Button/Button";
import { IEvent } from "@/helper/types/event";
import { Lang } from "@/helper/types/common";
import {
  IEventSchedule,
  createEventSchedule,
  updateEventSchedule,
} from "@/helper/api/viewEventSchedulesData";

type DayCode = "MO" | "TU" | "WE" | "TH" | "FR" | "SA" | "SU";

const DAY_CODES: DayCode[] = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
const BASE_EVENT_LANGUAGES = ["uk", "en", "nl", "de", "pl"] as const;

/**
 * Extract weekday codes from an existing RRULE string (e.g. "FREQ=WEEKLY;BYDAY=MO,WE,FR").
 */
function parseDaysFromRrule(rrule?: string): DayCode[] {
  if (!rrule) return ["WE"];
  const match = rrule.match(/BYDAY=([A-Z,]+)/i);
  if (!match) return ["WE"];
  const valid = new Set<DayCode>(DAY_CODES);
  return match[1]
    .toUpperCase()
    .split(",")
    .filter((d): d is DayCode => valid.has(d as DayCode));
}

function buildWeeklyRrule(days: DayCode[]): string {
  return `FREQ=WEEKLY;BYDAY=${days.join(",")}`;
}

function addMonthsToDateInput(baseDateStr: string, months: number): string {
  const date = baseDateStr ? new Date(baseDateStr) : new Date();
  date.setMonth(date.getMonth() + months);
  return date.toISOString().slice(0, 10);
}

interface EventScheduleFormProps {
  baseEvents: IEvent[];
  schedule?: IEventSchedule | null;
  token?: string;
  onCancel: () => void;
  onSaved: () => void;
}

export function EventScheduleForm({
  baseEvents,
  schedule,
  token,
  onCancel,
  onSaved,
}: EventScheduleFormProps) {
  const locale = useLocale() as Lang;
  const t = useTranslations("event_schedule");
  const todayStr = new Date().toISOString().slice(0, 10);

  const initialEventId =
    typeof schedule?.eventId === "string"
      ? schedule.eventId
      : schedule?.eventId?._id || baseEvents[0]?._id || "";

  const [eventId, setEventId] = useState<string>(initialEventId);

  const [selectedDays, setSelectedDays] = useState<DayCode[]>(
    parseDaysFromRrule(schedule?.rrule),
  );
  const [time, setTime] = useState(schedule?.time || "18:00");
  const [startDate, setStartDate] = useState(
    schedule?.startDate ? schedule.startDate.slice(0, 10) : todayStr,
  );
  const [endDate, setEndDate] = useState(
    schedule?.endDate ? schedule.endDate.slice(0, 10) : "",
  );
  const [price, setPrice] = useState<number>(schedule?.price ?? 0);
  const [seats, setSeats] = useState<number>(schedule?.seats ?? 10);
  const [type, setType] = useState<"online" | "location">(
    schedule?.type || "location",
  );
  const [city, setCity] = useState(schedule?.location?.city || "");
  const [address, setAddress] = useState(schedule?.location?.address || "");
  const [languages, setLanguages] = useState<string[]>(
    schedule?.languages?.length ? schedule.languages : ["en"],
  );
  const [customLang, setCustomLang] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rrulePreview = useMemo(
    () => (selectedDays.length > 0 ? buildWeeklyRrule(selectedDays) : ""),
    [selectedDays],
  );

  const toggleDay = (code: DayCode) => {
    setSelectedDays((prev) => {
      if (prev.includes(code)) {
        // Keep at least one weekday selected
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== code);
      }
      return [...prev, code].sort(
        (a, b) => DAY_CODES.indexOf(a) - DAY_CODES.indexOf(b),
      );
    });
  };

  const toggleLanguage = (code: string) => {
    setLanguages((prev) => {
      const next = prev.includes(code)
        ? prev.filter((item) => item !== code)
        : [...prev, code];
      return next.length > 0 ? next : ["en"];
    });
  };

  const addCustomLanguage = () => {
    const normalized = customLang.trim().toLowerCase();
    if (!normalized) return;
    if (!languages.includes(normalized)) {
      setLanguages((prev) => [...prev, normalized]);
    }
    setCustomLang("");
  };

  const getEventLabel = (ev: IEvent) => {
    if (typeof ev.title === "string") return ev.title;
    return ev.title?.[locale] || ev.title?.uk || ev.title?.en || t("untitled");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError(t("err_no_token"));
      return;
    }
    if (!eventId) {
      setError(t("err_no_event"));
      return;
    }
    if (selectedDays.length === 0) {
      setError(t("err_no_days"));
      return;
    }
    if (type === "location" && !city.trim()) {
      setError(t("err_no_city"));
      return;
    }

    const payload = {
      eventId,
      rrule: rrulePreview,
      time,
      timezone: "Europe/Amsterdam",
      startDate,
      endDate: endDate || null,
      price: Number(price),
      seats: Number(seats),
      type,
      languages,
      location: {
        city: type === "online" ? "Online" : city.trim(),
        address: type === "online" ? "" : address.trim(),
      },
    };

    try {
      setIsSubmitting(true);
      if (schedule?._id) {
        await updateEventSchedule(token, schedule._id, payload);
      } else {
        await createEventSchedule(token, payload);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("err_save_failed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 py-1">
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Base Event */}
      <div className="space-y-1.5">
        <label
          htmlFor="schedule-event"
          className="block text-xs font-bold uppercase tracking-wider text-slate-500"
        >
          {t("base_event")}
        </label>
        <select
          id="schedule-event"
          required
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-medium text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
        >
          {baseEvents.map((ev) => (
            <option key={ev._id} value={ev._id}>
              {getEventLabel(ev)}
            </option>
          ))}
        </select>
      </div>

      {/* Weekdays & Presets */}
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
            <Repeat size={14} className="text-blue-600" />
            {t("days_of_week")}
          </span>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedDays(["MO", "TU", "WE", "TH", "FR"])}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white border border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-600 transition cursor-pointer"
            >
              {t("preset_weekdays")}
            </button>
            <button
              type="button"
              onClick={() => setSelectedDays(["SA", "SU"])}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white border border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-600 transition cursor-pointer"
            >
              {t("preset_weekends")}
            </button>
            <button
              type="button"
              onClick={() => setSelectedDays([...DAY_CODES])}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white border border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-600 transition cursor-pointer"
            >
              {t("preset_daily")}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {DAY_CODES.map((code) => {
            const active = selectedDays.includes(code);
            return (
              <button
                key={code}
                type="button"
                onClick={() => toggleDay(code)}
                className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer border ${
                  active
                    ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                    : "bg-white text-slate-600 border-slate-200 hover:border-blue-300"
                }`}
              >
                {t(`day_${code}`)}
              </button>
            );
          })}
        </div>

        <p className="text-[11px] font-mono text-slate-400 truncate">
          {rrulePreview}
        </p>
      </div>

      {/* Date Range & Start Time */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <label
            htmlFor="schedule-start"
            className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-slate-500"
          >
            <CalendarDays size={13} />
            {t("start_date")}
          </label>
          <input
            id="schedule-start"
            type="date"
            required
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="schedule-end"
            className="block text-xs font-bold uppercase tracking-wider text-slate-500"
          >
            {t("end_date")}
          </label>
          <input
            id="schedule-end"
            type="date"
            min={startDate}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
          <div className="flex flex-wrap gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setEndDate(addMonthsToDateInput(startDate, 3))}
              className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
            >
              {t("plus_3_months")}
            </button>
            <button
              type="button"
              onClick={() => setEndDate(addMonthsToDateInput(startDate, 6))}
              className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
            >
              {t("plus_6_months")}
            </button>
            <button
              type="button"
              onClick={() => setEndDate("")}
              className="text-[10px] font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              {t("indefinite")}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="schedule-time"
            className="block text-xs font-bold uppercase tracking-wider text-slate-500"
          >
            {t("time_ams")}
          </label>
          <input
            id="schedule-time"
            type="time"
            required
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-bold text-slate-900 tabular-nums outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>
      </div>

      {/* Price & Seats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label
            htmlFor="schedule-price"
            className="block text-xs font-bold uppercase tracking-wider text-slate-500"
          >
            {t("price")} (€)
          </label>
          <input
            id="schedule-price"
            type="number"
            min={0}
            step="0.01"
            required
            value={price}
            onChange={(e) => setPrice(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-bold text-slate-900 tabular-nums outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="schedule-seats"
            className="block text-xs font-bold uppercase tracking-wider text-slate-500"
          >
            {t("seats")}
          </label>
          <input
            id="schedule-seats"
            type="number"
            min={1}
            required
            value={seats}
            onChange={(e) => setSeats(Math.max(1, Number(e.target.value) || 1))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-bold text-slate-900 tabular-nums outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>
      </div>

      {/* Event Type & Location */}
      <div className="space-y-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setType("location")}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition cursor-pointer ${
              type === "location"
                ? "bg-blue-50 text-blue-700 border-blue-200"
                : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            <MapPin size={14} />
            {t("type_offline")}
          </button>
          <button
            type="button"
            onClick={() => setType("online")}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition cursor-pointer ${
              type === "online"
                ? "bg-blue-50 text-blue-700 border-blue-200"
                : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            <Globe size={14} />
            {t("type_online")}
          </button>
        </div>

        {type === "location" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder={t("city_placeholder")}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
            <input
              type="text"
              placeholder={t("address_placeholder")}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
        )}
      </div>

      {/* Event Languages */}
      <div className="space-y-2">
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
          Languages
        </label>

        <div className="flex flex-wrap gap-2">
          {Array.from(new Set([...BASE_EVENT_LANGUAGES, ...languages])).map(
            (code) => {
              const selected = languages.includes(code);
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => toggleLanguage(code)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase border transition cursor-pointer ${
                    selected
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:border-emerald-400"
                  }`}
                >
                  {code}
                </button>
              );
            },
          )}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={customLang}
            onChange={(e) => setCustomLang(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustomLanguage();
              }
            }}
            placeholder="Custom language (e.g. fr, es)"
            className="flex-1 px-3 py-2 text-sm rounded-xl border border-slate-200 outline-none focus:border-blue-500"
          />
          <button
            type="button"
            onClick={addCustomLanguage}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
          >
            + Add
          </button>
        </div>
      </div>

      {/* Actions */}
      <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition cursor-pointer"
        >
          {t("cancel")}
        </button>
        <Button type="submit" disabled={isSubmitting} className="min-w-[140px]">
          {isSubmitting ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 size={15} className="animate-spin" />
              {t("saving")}
            </span>
          ) : schedule?._id ? (
            t("update_schedule")
          ) : (
            t("create_schedule")
          )}
        </Button>
      </div>
    </form>
  );
}
