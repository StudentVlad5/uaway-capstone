"use client";

import {
  getPublickServiceCategories,
  getPublicProductsCategories,
} from "@/helper/api/getPublicData";
import { ICategory } from "@/helper/types/category";
import { Lang } from "@/helper/types/common";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useMemo, useCallback } from "react";
import { LocationInput } from "../UI/LocationAutocomplete/LocationInput";
import { motion, AnimatePresence } from "framer-motion";
import LanguageSelect from "../LanguageSelect/LanguageSelect";
import {
  ChevronDown,
  Search,
  SlidersHorizontal,
  RotateCcw,
  Check,
} from "lucide-react";
import { IFilterState, MastersFilterProps } from "@/helper/types/filterSearch";
import MultiSelect from "../UI/MultiSelect/MultiSelect";
import { setFilterCoordinates } from "@/lib/Utils/specialistMetrics";

const DEFAULT_STATE: IFilterState = {
  search: "",
  categories: [],
  location: null,
  radius: 50,
  languages: [],
};

export default function MastersFilter({
  initialFilters,
  onApply,
  onReset,
  type,
}: MastersFilterProps) {
  const t = useTranslations("specialists");
  const locale = useLocale() as Lang;

  const [localFilters, setLocalFilters] =
    useState<IFilterState>(initialFilters);
  const [prevInitialFilters, setPrevInitialFilters] =
    useState<IFilterState>(initialFilters);
  const [categories, setCategories] = useState<ICategory[]>([]);
  const [isOpen, setIsOpen] = useState(true);

  // Sync localFilters when initialFilters prop changes without calling setState in useEffect
  if (JSON.stringify(prevInitialFilters) !== JSON.stringify(initialFilters)) {
    setPrevInitialFilters(initialFilters);
    setLocalFilters(initialFilters);
  }

  const syncFilterLocation = useCallback((loc: IFilterState["location"]) => {
    if (loc?.lat && loc?.lng && loc.lat !== 0 && loc.lng !== 0) {
      const shortLabel = loc.address ? loc.address.split(",")[0].trim() : "";
      setFilterCoordinates({
        lat: loc.lat,
        lng: loc.lng,
        label: shortLabel,
      });
    } else {
      setFilterCoordinates(null);
    }
  }, []);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (localFilters.search.trim()) count += 1;
    if (localFilters.categories.length > 0) count += 1;
    if (localFilters.location !== null) count += 1;
    if (localFilters.radius !== DEFAULT_STATE.radius) count += 1;
    if (localFilters.languages.length > 0) count += 1;
    return count;
  }, [localFilters]);

  const isDirty = activeFiltersCount > 0;

  const isChangedFromApplied = useMemo(() => {
    return JSON.stringify(localFilters) !== JSON.stringify(initialFilters);
  }, [localFilters, initialFilters]);

  useEffect(() => {
    syncFilterLocation(initialFilters.location);
  }, [initialFilters.location, syncFilterLocation]);

  useEffect(() => {
    return () => {
      setFilterCoordinates(null);
    };
  }, []);

  const categoryOptions = useMemo(
    () => categories.map((c) => ({ id: c._id, label: c.title[locale] })),
    [categories, locale],
  );

  useEffect(() => {
    const fetchCategory = async () => {
      try {
        const data =
          type === "products"
            ? await getPublicProductsCategories()
            : await getPublickServiceCategories();
        setCategories(data);
      } catch (error) {
        console.error("Failed to fetch data:", error);
      }
    };
    fetchCategory();
  }, [type]);

  return (
    <section className="relative z-20 bg-white rounded-3xl border border-slate-200/90 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] mb-8">
      {/* Header Bar */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors cursor-pointer ${
          isOpen ? "rounded-t-3xl" : "rounded-3xl"
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
            <SlidersHorizontal size={16} />
          </span>
          <span className="text-sm font-extrabold text-slate-900 tracking-tight">
            {t.has("filters_title") ? t("filters_title") : t("Search")}
          </span>
          {activeFiltersCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[1.375rem] h-[1.375rem] px-1.5 rounded-full bg-blue-600 text-white text-[11px] font-bold tabular-nums">
              {activeFiltersCount}
            </span>
          )}
        </div>

        <motion.div
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="w-8 h-8 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center shrink-0"
        >
          <ChevronDown size={18} />
        </motion.div>
      </button>

      {/* Collapsible Filter Controls */}
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0, overflow: "hidden" }}
            animate={{
              height: "auto",
              opacity: 1,
              transitionEnd: { overflow: "visible" },
            }}
            exit={{ height: 0, opacity: 0, overflow: "hidden" }}
            transition={{ duration: 0.28, ease: "easeInOut" }}
          >
            <div className="px-5 sm:px-6 pb-6 pt-2 border-t border-slate-100">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end mt-3">
                {/* 1. Search by name */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    {t("Search")}
                  </label>
                  <div className="relative">
                    <Search
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                    />
                    <input
                      placeholder={t("master_name") + "..."}
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                      value={localFilters.search}
                      onChange={(e) =>
                        setLocalFilters({
                          ...localFilters,
                          search: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                {/* 2. Categories multi-select */}
                <div className="space-y-1.5">
                  <MultiSelect
                    label={t("Category")}
                    options={categoryOptions}
                    selectedIds={localFilters.categories}
                    placeholder={t("all category")}
                    showSearch={true}
                    onChange={(ids) =>
                      setLocalFilters({ ...localFilters, categories: ids })
                    }
                  />
                </div>

                {/* 3. Location autocomplete */}
                <div className="space-y-1.5">
                  <LocationInput
                    label={t("Location")}
                    value={localFilters.location || undefined}
                    onChange={(val) =>
                      setLocalFilters({ ...localFilters, location: val })
                    }
                  />
                </div>

                {/* 4. Radius slider */}
                <div className="space-y-2 bg-slate-50/80 px-3.5 py-2.5 rounded-xl border border-slate-200/80">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      {t("Radius")}
                    </label>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100 text-[11px] font-extrabold tabular-nums">
                      {localFilters.radius} {t("km")}
                    </span>
                  </div>
                  <input
                    title="distantion"
                    type="range"
                    min="5"
                    max="200"
                    step="5"
                    className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    value={localFilters.radius}
                    onChange={(e) =>
                      setLocalFilters({
                        ...localFilters,
                        radius: Number(e.target.value),
                      })
                    }
                  />
                </div>

                {/* 5. Languages */}
                {type !== "products" && (
                  <div className="md:col-span-2 lg:col-span-4 pt-1">
                    <LanguageSelect
                      selectedLanguages={localFilters.languages}
                      onChange={(langs) =>
                        setLocalFilters({ ...localFilters, languages: langs })
                      }
                    />
                  </div>
                )}
              </div>

              {/* Action Footer */}
              <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  {isChangedFromApplied && (
                    <span className="inline-flex items-center gap-1.5 font-medium text-blue-600">
                      <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                      {t.has("unsaved_changes")
                        ? t("unsaved_changes")
                        : t("apply filter")}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setLocalFilters(DEFAULT_STATE);
                      setFilterCoordinates(null);
                      onReset();
                    }}
                    disabled={!isDirty}
                    className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-all ${
                      isDirty
                        ? "border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50/70 cursor-pointer"
                        : "border-transparent text-slate-300 cursor-not-allowed"
                    }`}
                  >
                    <RotateCcw size={14} />
                    <span>{t("Reset")}</span>
                  </button>

                  <motion.button
                    type="button"
                    whileTap={
                      isChangedFromApplied ? { scale: 0.96 } : undefined
                    }
                    onClick={() => {
                      syncFilterLocation(localFilters.location);
                      onApply(localFilters);
                    }}
                    className={`inline-flex items-center gap-1.5 px-6 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all ${
                      isChangedFromApplied
                        ? "bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/20 hover:shadow-md hover:shadow-blue-600/30 cursor-pointer"
                        : "bg-slate-100 text-slate-400 cursor-not-allowed"
                    }`}
                    disabled={!isChangedFromApplied}
                  >
                    <Check size={15} />
                    <span>{t("apply filter")}</span>
                  </motion.button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
