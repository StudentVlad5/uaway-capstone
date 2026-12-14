"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { ICategory } from "@/helper/types/category";
import { Input } from "@/components/UI/Input/Input";
import { Button } from "@/components/UI/Button/Button";
import { Lang } from "@/helper/types/common";
import { saveCategory } from "@/helper/api/viewNewsCategoriesData";
import { saveServiceCategory } from "@/helper/api/viewServiceCategoriesData";
import { saveProductCategory } from "@/helper/api/viewProductCategoriesData";
import { useTranslations } from "next-intl";

const langs: Lang[] = ["uk", "en", "nl", "de", "pl"];
const emptyMultilang: Record<Lang, string> = {
  uk: "",
  en: "",
  nl: "",
  de: "",
  pl: "",
};

interface Props {
  category: ICategory | null;
  onSaved: () => void;
  onCancel?: () => void;
  token?: string;
  type?: "product" | "service" | "news";
}

export const CategoryForm = ({
  category,
  onSaved,
  onCancel,
  token,
  type,
}: Props) => {
  const draftStorageKey = `uaway_category_draft_${type || "default"}_${category?._id || "new"}`;

  const [activeLang, setActiveLang] = useState<Lang>("uk");
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [draftRestored, setDraftRestored] = useState(false);

  const [form, setForm] = useState<Partial<ICategory>>(() => {
    const baseForm: Partial<ICategory> = {
      ...(category?._id ? { _id: category._id } : {}),
      title: { ...emptyMultilang, ...category?.title },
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
          };
        }
      } catch {
        // Ignore malformed localStorage draft
      }
    }

    return baseForm;
  });

  const t = useTranslations("profile");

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

  const isLangComplete = (l: Lang) => {
    return Boolean(form.title?.[l]?.trim());
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};

    const incompleteLangs = langs.filter((l) => !isLangComplete(l));
    if (incompleteLangs.length > 0) {
      const firstMissing = incompleteLangs[0];
      setActiveLang(firstMissing);

      newErrors.title = `${t("error_category_name_required")} (${firstMissing.toUpperCase()})`;
      newErrors.langs = `${t("error_all_langs_required")}: ${incompleteLangs
        .map((l) => l.toUpperCase())
        .join(", ")}`;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;

    const payload: Partial<ICategory> = {
      ...(category?._id ? { _id: category._id } : {}),
      title: {
        uk: form.title?.uk?.trim() || "",
        en: form.title?.en?.trim() || "",
        nl: form.title?.nl?.trim() || "",
        de: form.title?.de?.trim() || "",
        pl: form.title?.pl?.trim() || "",
      },
    };

    try {
      setIsLoading(true);
      let res = null;
      const successMsg = t("category_saved_success");

      if (type === "service") {
        res = await saveServiceCategory(token, payload, successMsg);
      } else if (type === "product") {
        res = await saveProductCategory(token, payload, successMsg);
      } else {
        res = await saveCategory(token, payload, successMsg);
      }

      if (res) {
        clearDraft();
        onSaved();
      }
    } catch (error) {
      console.error("Failed to save category:", error);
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
    <div className="space-y-6 p-6 bg-white border rounded-2xl shadow-xl text-gray-800">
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

      {/* Language Tabs with completion indicators */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span className="font-bold uppercase">{t("translation_header")}</span>
          <span>
            {t("filled_count")}: {langs.filter((l) => isLangComplete(l)).length}{" "}
            / {langs.length}
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1 sm:gap-2 p-1 bg-gray-100 rounded-x">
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

      {/* Category Title Input for activeLang */}
      <div className="space-y-2">
        <Input
          id={`category-title-${activeLang}`}
          label={`${t("category_name_label")} (${activeLang.toUpperCase()}) *`}
          value={form.title?.[activeLang] ?? ""}
          onChange={(e) => {
            setForm({
              ...form,
              title: { ...form.title!, [activeLang]: e.target.value },
            });
            setErrors((prev) => ({ ...prev, title: "", langs: "" }));
          }}
        />
        <ErrorMsg field="title" />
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
          className="sm:w-1/3 py-3.5 rounded-xl text-sm font-bold bg-slate-200 text-slate-800 hover:bg-slate-300 inline-flex items-center justify-center gap-1.5"
        >
          <X size={16} />
          <span>{t("close_without_saving")}</span>
        </Button>

        <Button
          type="button"
          onClick={handleSave}
          disabled={isLoading}
          className="sm:flex-1 py-3.5 rounded-xl text-base font-extrabold shadow-blue-200 shadow-lg"
        >
          {isLoading ? t("loading") : t("saveButton")}
        </Button>
      </div>
    </div>
  );
};
