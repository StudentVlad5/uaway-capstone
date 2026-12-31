"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { IEvent } from "@/helper/types/event";
import { Input } from "@/components/UI/Input/Input";
import { Button } from "@/components/UI/Button/Button";
import { useLocale, useTranslations } from "next-intl";
import { SaveEvent } from "@/helper/api/viewEventsData";
import { ITranslatableString } from "@/helper/types/category";
import Image from "next/image";
import { langs, emptyMultilang } from "@/components/Administration/types";
import { EventFormState } from "@/components/Administration/types";

export function parseLegacyDuration(value: unknown): number | null {
  if (value == null) return null;

  const raw = String(value).trim().toLowerCase().replace(",", ".");
  if (!raw) return null;

  const hours = raw.match(
    /^(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h|год)(?:\s*(\d+)\s*(?:minutes?|mins?|m|хв))?$/,
  );
  if (hours) {
    const total = Number(hours[1]) * 60 + Number(hours[2] ?? 0);
    return Number.isInteger(total) && total >= 1 && total <= 10080
      ? total
      : null;
  }

  const minutes = raw.match(/^(\d+)\s*(?:minutes?|mins?|m|хв)?$/);
  if (!minutes) return null;

  const total = Number(minutes[1]);
  return total >= 1 && total <= 10080 ? total : null;
}

export const EventForm = ({
  event,
  onSaved,
  onCancel,
  token,
  specialists,
  categories,
  userRole,
}: {
  event: IEvent | null;
  onSaved: () => void;
  onCancel?: () => void;
  token?: string;
  specialists: { _id: string; name: string | ITranslatableString }[];
  categories: { _id: string; title: string | ITranslatableString }[];
  userRole: string;
}) => {
  const locale = useLocale() as keyof ITranslatableString;
  const t = useTranslations("event_form");
  const draftStorageKey = `uaway_event_draft_${event?._id || "new"}`;

  const [activeLang, setActiveLang] = useState<(typeof langs)[number]>("uk");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [draftRestored, setDraftRestored] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>(event?.images || []);

  const [form, setForm] = useState<EventFormState>(() => {
    const baseForm: EventFormState = {
      title: {
        ...emptyMultilang,
        ...(typeof event?.title === "object" ? event.title : {}),
      },
      description: {
        ...emptyMultilang,
        ...(typeof event?.description === "object" ? event.description : {}),
      },
      article_event: event?.article_event ?? "",
      durationMinutes:
        event?.durationMinutes !== undefined
          ? String(event.durationMinutes)
          : (() => {
              const legacy = parseLegacyDuration(event?.duration);
              return legacy !== null ? String(legacy) : event ? "" : "120";
            })(),
      category: event?.category ?? "",
      rating: event?.rating ?? 5,
      specialistId: event?.specialistId ?? "",
    };

    if (typeof window !== "undefined") {
      try {
        const savedDraft = localStorage.getItem(draftStorageKey);
        if (savedDraft) {
          const parsed = JSON.parse(savedDraft);
          return {
            ...baseForm,
            ...parsed,
            title: { ...emptyMultilang, ...parsed.title },
            description: { ...emptyMultilang, ...parsed.description },
          };
        }
      } catch {
        // Ignore malformed localStorage draft
      }
    }

    return baseForm;
  });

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

  // Auto-save form state to localStorage so accidental refreshes never lose translations
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(draftStorageKey, JSON.stringify(form));
    } catch {
      // Ignore storage quota errors
    }
  }, [form, draftStorageKey]);

  // Auto-assign specialist for seller accounts with a single profile
  useEffect(() => {
    if (
      userRole === "seller" &&
      specialists.length === 1 &&
      !form.specialistId
    ) {
      setForm((p) => ({ ...p, specialistId: specialists[0]._id }));
    }
  }, [userRole, specialists, form.specialistId]);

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

  // Check whether all required translated fields are explicitly filled for a given language
  const isLangComplete = (l: (typeof langs)[number]) => {
    return Boolean(form.title?.[l]?.trim() && form.description?.[l]?.trim());
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};

    const incompleteLangs = langs.filter((l) => !isLangComplete(l));
    if (incompleteLangs.length > 0) {
      const firstMissing = incompleteLangs[0];
      setActiveLang(firstMissing);

      if (!form.title?.[firstMissing]?.trim()) {
        newErrors.title = `${t("error_title")} (${firstMissing.toUpperCase()})`;
      }
      if (!form.description?.[firstMissing]?.trim()) {
        newErrors.description = `${t("error_description")} (${firstMissing.toUpperCase()})`;
      }

      newErrors.langs = `${t("error_all_langs_required")}: ${incompleteLangs
        .map((l) => l.toUpperCase())
        .join(", ")}`;
    }

    if (form.durationMinutes !== "" && form.durationMinutes !== undefined) {
      const duration = Number(form.durationMinutes);
      if (!Number.isInteger(duration) || duration < 1 || duration > 10080) {
        newErrors.durationMinutes = t("error_duration_minutes");
      }
    }

    if (!form.category) {
      newErrors.category = t("error_category");
    }
    if (!form.specialistId) {
      newErrors.specialist = t("error_specialist");
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;

    const cleanMultilang = (
      obj?: Partial<Record<(typeof langs)[number], string>>,
    ): ITranslatableString => ({
      uk: obj?.uk?.trim() || "",
      en: obj?.en?.trim() || "",
      nl: obj?.nl?.trim() || "",
      de: obj?.de?.trim() || "",
      pl: obj?.pl?.trim() || "",
    });

    const { durationMinutes: rawDuration, ...rest } = form;

    const payload = {
      ...rest,
      ...(rawDuration !== "" &&
        rawDuration !== undefined && {
          durationMinutes: Number(rawDuration),
        }),
      title: cleanMultilang(form.title),
      description: cleanMultilang(form.description),
    };

    const fd = new FormData();
    fd.append("data", JSON.stringify(payload));
    imageFiles.forEach((file) => fd.append("images", file));

    try {
      setIsLoading(true);
      await SaveEvent(token, event, fd, t("saved_success"));
      clearDraft();
      onSaved();
    } catch (err) {
      console.error("Failed to save event:", err);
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
    <div className="w-full max-w-3xl mx-auto space-y-4 sm:space-y-6 p-3 sm:p-6 bg-white sm:border sm:rounded-2xl sm:shadow-xl text-gray-800 overflow-x-hidden">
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

      {/* Language Tabs with per-language translation completion indicator */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span className="font-bold uppercase">{t("translation_header")}</span>
          <span>
            {t("filled_count")}: {langs.filter((l) => isLangComplete(l)).length}{" "}
            / {langs.length}
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1 sm:gap-2 p-1 bg-gray-100 rounded-xl">
          {langs.map((l) => {
            const complete = isLangComplete(l);
            return (
              <button
                type="button"
                key={l}
                onClick={() => setActiveLang(l)}
                className={`min-w-0 py-1.5 sm:py-2 px-1 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-1 sm:gap-1.5 ${
                  activeLang === l
                    ? "bg-white shadow text-blue-600"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                <span>{l.toUpperCase()}</span>
                <span
                  title={complete ? t("lang_complete") : t("lang_incomplete")}
                  className={`w-2 h-2 rounded-full ${
                    complete ? "bg-emerald-500" : "bg-amber-400"
                  }`}
                />
              </button>
            );
          })}
        </div>

        <ErrorMsg field="langs" />
      </div>

      {/* Multilingual Title & Description for activeLang */}
      <div className="space-y-4">
        <div>
          <Input
            id={`title-${activeLang}`}
            label={`${t("title", { lang: activeLang.toUpperCase() })} *`}
            value={form.title[activeLang] ?? ""}
            onChange={(e) =>
              setForm({
                ...form,
                title: { ...form.title, [activeLang]: e.target.value },
              })
            }
          />
          <ErrorMsg field="title" />
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor={`desc-${activeLang}`}
            className="text-sm font-bold block"
          >
            {t("description", { lang: activeLang.toUpperCase() })} *
          </label>
          <textarea
            id={`desc-${activeLang}`}
            className="w-full border rounded-xl p-3 text-sm h-32 focus:ring-2 focus:ring-blue-500 outline-none"
            placeholder={t("description_placeholder")}
            value={form.description[activeLang] ?? ""}
            onChange={(e) =>
              setForm({
                ...form,
                description: {
                  ...form.description,
                  [activeLang]: e.target.value,
                },
              })
            }
          />
          <ErrorMsg field="description" />
        </div>
      </div>

      <hr />

      {/* Event Details Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input
          id="article_event"
          label={t("article")}
          value={form.article_event}
          onChange={(e) => setForm({ ...form, article_event: e.target.value })}
        />

        {/* Category Select */}
        <div className="flex flex-col gap-1">
          <label htmlFor="event-category" className="text-sm font-bold">
            {t("category")} *
          </label>
          <select
            id="event-category"
            title="category"
            className="border p-2 rounded-xl h-[45px] bg-white focus:ring-2 focus:ring-blue-500 outline-none"
            value={form.category}
            onChange={(e) => {
              setForm({ ...form, category: e.target.value });
              setErrors((prev) => ({ ...prev, category: "" }));
            }}
          >
            <option value="">{t("category_select")}</option>
            {categories.map((cat) => (
              <option key={cat._id} value={cat._id}>
                {typeof cat.title === "object"
                  ? cat.title[locale] || cat.title.uk
                  : cat.title}
              </option>
            ))}
          </select>
          <ErrorMsg field="category" />
        </div>

        <div>
          <Input
            id="durationMinutes"
            label={`${t("duration")} (min)`}
            type="number"
            min={1}
            max={10080}
            step={1}
            value={form.durationMinutes ?? ""}
            onChange={(e) => {
              setForm({ ...form, durationMinutes: e.target.value });
              setErrors((prev) => ({ ...prev, durationMinutes: "" }));
            }}
          />
          <ErrorMsg field="durationMinutes" />
        </div>

        <Input
          id="rating"
          label={t("rating")}
          type="number"
          min={1}
          max={10}
          value={form.rating}
          onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}
        />
      </div>

      {/* Specialist Select */}
      <div className="flex flex-col gap-1 p-4 rounded-2xl bg-slate-50 border border-slate-200">
        <label htmlFor="event-specialist" className="text-sm font-bold">
          {t("specialist")} *
        </label>
        <select
          id="event-specialist"
          title="specialists"
          className="border p-2 rounded-xl h-[45px] bg-white focus:ring-2 focus:ring-blue-500 outline-none"
          value={form.specialistId}
          onChange={(e) => {
            setForm({ ...form, specialistId: e.target.value });
            setErrors((prev) => ({ ...prev, specialist: "" }));
          }}
          disabled={userRole === "seller" && specialists.length <= 1}
        >
          <option value="">{t("specialist_select")}</option>
          {specialists.map((spec) => (
            <option key={spec._id} value={spec._id}>
              {typeof spec.name === "object"
                ? spec.name[locale] || spec.name.uk
                : spec.name}
            </option>
          ))}
        </select>
        {userRole === "seller" && (
          <p className="text-xs text-gray-500 mt-1">{t("seller_hint")}</p>
        )}
        <ErrorMsg field="specialist" />
      </div>

      {/* Images Upload & Previews */}
      <div className="bg-gray-50 p-4 rounded-xl border border-dashed border-gray-300 space-y-3">
        <label className="block text-sm font-bold">{t("images")}</label>
        <input
          title="images"
          type="file"
          multiple
          accept="image/*"
          className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
          onChange={(e) => {
            const files = Array.from(e.target.files || []).slice(0, 3);
            setImageFiles(files);
            setPreviews(files.map((f) => URL.createObjectURL(f)));
          }}
        />
        {previews.length > 0 && (
          <div className="flex gap-2 pt-1 flex-wrap">
            {previews.map((src, i) => (
              <div key={i} className="relative w-16 h-16">
                <Image
                  src={src}
                  fill
                  className="rounded-lg border bg-white object-cover"
                  alt={`Preview ${i + 1}`}
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {errors.global && (
        <p className="text-red-600 text-sm font-semibold text-center">
          {errors.global}
        </p>
      )}

      {/* Action Buttons: Close without saving & Save */}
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
          onClick={handleSave}
          disabled={isLoading}
          className="sm:flex-1 py-4 rounded-xl text-lg font-extrabold shadow-blue-200 shadow-lg"
        >
          {isLoading ? t("saving") : t("save")}
        </Button>
      </div>
    </div>
  );
};
