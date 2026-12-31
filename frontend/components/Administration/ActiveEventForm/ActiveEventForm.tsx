"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { saveActiveEvent } from "@/helper/api/viewActiveEventsData";
import { IActiveEvent } from "@/helper/types/activeEvent";
import { IEvent } from "@/helper/types/event";
import { Input } from "@/components/UI/Input/Input";
import { Button } from "@/components/UI/Button/Button";
import { useLocale, useTranslations } from "next-intl";
import { Lang } from "@/helper/types/common";

interface ActiveEventFormState {
  eventId: string;
  date: string;
  time: string;
  price: number;
  seats: number;
  location: {
    city: string;
    address: string;
  };
  status: "active" | "blocked" | "archived";
  type: "location" | "online";
  languages: string[];
}
const BASE_EVENT_LANGUAGES = ["uk", "en", "nl", "de", "pl"] as const;

export const ActiveEventForm = ({
  baseEvents,
  activeEvent,
  token,
  onSaved,
  onCancel,
}: {
  baseEvents: IEvent[];
  activeEvent: IActiveEvent | null;
  token: string | undefined;
  onSaved: () => void;
  onCancel?: () => void;
}) => {
  const locale = useLocale() as Lang;
  const t = useTranslations("active_event_form");
  const draftStorageKey = `uaway_active_event_draft_${activeEvent?._id || "new"}`;

  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [draftRestored, setDraftRestored] = useState(false);

  const [form, setForm] = useState<ActiveEventFormState>(() => {
    const baseForm: ActiveEventFormState = {
      eventId: activeEvent?.eventId || "",
      date: activeEvent?.date
        ? new Date(activeEvent.date).toISOString().split("T")[0]
        : "",
      time: activeEvent?.time || "",
      price: activeEvent?.price ?? 0,
      seats: activeEvent?.seats ?? 20,
      location: {
        city: activeEvent?.location?.city || "",
        address: activeEvent?.location?.address || "",
      },
      status: activeEvent?.status || "active",
      type: activeEvent?.type || "online",
      languages: activeEvent?.languages?.length
        ? activeEvent.languages
        : ["en"],
    };

    if (typeof window !== "undefined") {
      try {
        const savedDraft = localStorage.getItem(draftStorageKey);
        if (savedDraft) {
          const parsed = JSON.parse(savedDraft);
          return {
            ...baseForm,
            ...parsed,
            location: {
              ...baseForm.location,
              ...(parsed.location || {}),
            },
          };
        }
      } catch {
        // Ignore malformed localStorage draft
      }
    }

    return baseForm;
  });
  const [languages] = useState<string[]>(
    activeEvent?.languages?.length ? activeEvent.languages : ["en"],
  );
  const [customLang, setCustomLang] = useState("");

  const toggleLanguage = (code: string) => {
    setForm((prev) => {
      const next = prev.languages.includes(code)
        ? prev.languages.filter((item) => item !== code)
        : [...prev.languages, code];
      return { ...prev, languages: next.length > 0 ? next : ["en"] };
    });
  };

  const addCustomLanguage = () => {
    const normalized = customLang.trim().toLowerCase();
    if (!normalized) return;
    setForm((prev) =>
      prev.languages.includes(normalized)
        ? prev
        : { ...prev, languages: [...prev.languages, normalized] },
    );
    setCustomLang("");
  };

  // Detect if draft was restored on mount
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      localStorage.getItem(draftStorageKey)
    ) {
      setDraftRestored(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-save form state to localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(draftStorageKey, JSON.stringify(form));
    } catch {
      // Ignore storage quota errors
    }
  }, [form, draftStorageKey]);

  const clearDraft = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(draftStorageKey);
    }
    setDraftRestored(false);
  };

  const handleCloseWithoutSaving = () => {
    clearDraft();
    if (onCancel) {
      onCancel();
    } else {
      onSaved();
    }
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!form.eventId) {
      newErrors.eventId = t("error_event_required");
    }
    if (!form.date) {
      newErrors.date = t("error_date_required");
    }
    if (!form.time) {
      newErrors.time = t("error_time_required");
    }
    if (!form.location.city.trim()) {
      newErrors.city = t("error_city_required");
    }
    if (Number(form.seats) < 1) {
      newErrors.seats = t("error_seats_min");
    }
    if (Number(form.price) < 0) {
      newErrors.price = t("error_price_min");
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsLoading(true);
    try {
      await saveActiveEvent(
        token ?? "",
        activeEvent?._id ?? "",
        { ...form, languages },
        t("saved_success"),
      );
      clearDraft();
      onSaved();
    } catch (err) {
      console.error("Failed to save active event:", err);
      setErrors((prev) => ({
        ...prev,
        global: t("error_save_server"),
      }));
    } finally {
      setIsLoading(false);
    }
  };

  const ErrorMsg = ({ field }: { field: string }) => (
    <AnimatePresence mode="wait">
      {errors[field] && (
        <motion.p
          initial={{ height: 0, opacity: 0, y: -5 }}
          animate={{ height: "auto", opacity: 1, y: 0 }}
          exit={{ height: 0, opacity: 0 }}
          className="text-red-500 text-xs mt-1 font-medium"
        >
          {errors[field]}
        </motion.p>
      )}
    </AnimatePresence>
  );

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 max-w-3xl mx-auto p-6 bg-white border rounded-2xl shadow-xl text-gray-800"
    >
      {/* Local draft notification banner */}
      {draftRestored && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <span>{t("draft_restored")}</span>
          <button
            type="button"
            onClick={clearDraft}
            className="font-bold underline hover:text-amber-950 cursor-pointer"
          >
            {t("reset_draft")}
          </button>
        </div>
      )}

      {/* Base event & Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="eventId" className="text-sm font-bold">
            {t("select_event")} *
          </label>
          <select
            id="eventId"
            title="eventId"
            className="border p-2 rounded-xl h-[45px] bg-white focus:ring-2 focus:ring-blue-500 outline-none"
            value={form.eventId}
            onChange={(e) => {
              setForm({ ...form, eventId: e.target.value });
              setErrors((prev) => ({ ...prev, eventId: "" }));
            }}
          >
            <option value="">{t("select_event_placeholder")}</option>
            {baseEvents.map((ev) => (
              <option key={ev._id} value={ev._id}>
                {typeof ev.title === "string"
                  ? ev.title
                  : ev.title?.[locale] || ev.title?.uk}
              </option>
            ))}
          </select>
          <ErrorMsg field="eventId" />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="status" className="text-sm font-bold">
            {t("status")}
          </label>
          <select
            id="status"
            title="status"
            className="border p-2 rounded-xl h-[45px] bg-white focus:ring-2 focus:ring-blue-500 outline-none"
            value={form.status}
            onChange={(e) =>
              setForm({
                ...form,
                status: e.target.value as "active" | "archived",
              })
            }
          >
            <option value="active">{t("status_active")}</option>
            <option value="archived">{t("status_archived")}</option>
          </select>
        </div>
      </div>

      {/* Date & Time */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Input
            id="date"
            label={`${t("date")} *`}
            type="date"
            value={form.date}
            onChange={(e) => {
              setForm({ ...form, date: e.target.value });
              setErrors((prev) => ({ ...prev, date: "" }));
            }}
          />
          <ErrorMsg field="date" />
        </div>

        <div>
          <Input
            id="time"
            label={`${t("time")} *`}
            type="time"
            value={form.time}
            onChange={(e) => {
              setForm({ ...form, time: e.target.value });
              setErrors((prev) => ({ ...prev, time: "" }));
            }}
          />
          <ErrorMsg field="time" />
        </div>
      </div>

      {/* Format & Location */}
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="type" className="text-sm font-bold">
            {t("format")}
          </label>
          <select
            id="type"
            title="type"
            className="border p-2 rounded-xl h-[45px] bg-white focus:ring-2 focus:ring-blue-500 outline-none"
            value={form.type}
            onChange={(e) =>
              setForm({
                ...form,
                type: e.target.value as "location" | "online",
              })
            }
          >
            <option value="online">{t("type_online")}</option>
            <option value="location">{t("type_location")}</option>
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Input
              id="city"
              label={`${t("city")} *`}
              value={form.location.city}
              onChange={(e) => {
                setForm({
                  ...form,
                  location: { ...form.location, city: e.target.value },
                });
                setErrors((prev) => ({ ...prev, city: "" }));
              }}
            />
            <ErrorMsg field="city" />
          </div>

          <Input
            id="address"
            label={t("address")}
            value={form.location.address}
            onChange={(e) =>
              setForm({
                ...form,
                location: { ...form.location, address: e.target.value },
              })
            }
          />
        </div>
      </div>

      {/* Seats & Price */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Input
            id="seats"
            label={`${t("seats")} *`}
            type="number"
            min={1}
            value={form.seats}
            onChange={(e) => {
              setForm({ ...form, seats: Number(e.target.value) });
              setErrors((prev) => ({ ...prev, seats: "" }));
            }}
          />
          <ErrorMsg field="seats" />
        </div>

        <div>
          <Input
            id="price"
            label={`${t("price")} (€) *`}
            type="number"
            min={0}
            value={form.price}
            onChange={(e) => {
              setForm({ ...form, price: Number(e.target.value) });
              setErrors((prev) => ({ ...prev, price: "" }));
            }}
          />
          <ErrorMsg field="price" />
        </div>
      </div>

      {errors.global && (
        <p className="text-red-600 text-sm font-semibold text-center">
          {errors.global}
        </p>
      )}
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

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        <Button
          type="button"
          onClick={handleCloseWithoutSaving}
          disabled={isLoading}
          className="sm:w-1/3 py-4 rounded-xl text-sm font-bold bg-slate-200 text-slate-800 hover:bg-slate-300 inline-flex items-center justify-center gap-1.5"
        >
          <X size={16} />
          <span>{t("close_without_saving")}</span>
        </Button>

        <Button
          type="submit"
          disabled={isLoading}
          className="sm:flex-1 py-4 rounded-xl text-lg font-extrabold shadow-blue-200 shadow-lg"
        >
          {isLoading ? t("saving") : t("save")}
        </Button>
      </div>
    </form>
  );
};
