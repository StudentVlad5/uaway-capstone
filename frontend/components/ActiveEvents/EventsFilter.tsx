"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslations } from "next-intl";
import {
  ChevronDown,
  Search,
  SlidersHorizontal,
  RotateCcw,
  Check,
} from "lucide-react";
import MultiSelect from "../UI/MultiSelect/MultiSelect";

export interface IEventsFilterState {
  search: string;
  categories: string[];
}

export const DEFAULT_EVENTS_FILTERS: IEventsFilterState = {
  search: "",
  categories: [],
};

export interface EventsFilterOption {
  id: string;
  label: string;
}

interface EventsFilterProps {
  initialFilters: IEventsFilterState;
  categoryOptions: EventsFilterOption[];
  onApply: (filters: IEventsFilterState) => void;
  onReset: () => void;
}

export default function EventsFilter({
  initialFilters,
  categoryOptions,
  onApply,
  onReset,
}: EventsFilterProps) {
  const t = useTranslations("events");
  const tSpec = useTranslations("specialists");

  const [localFilters, setLocalFilters] =
    useState<IEventsFilterState>(initialFilters);
  const [prevInitialFilters, setPrevInitialFilters] =
    useState<IEventsFilterState>(initialFilters);
  const [isOpen, setIsOpen] = useState(true);

  // Sync localFilters when initialFilters prop changes without calling setState in useEffect
  if (JSON.stringify(prevInitialFilters) !== JSON.stringify(initialFilters)) {
    setPrevInitialFilters(initialFilters);
    setLocalFilters(initialFilters);
  }

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (localFilters.search.trim()) count += 1;
    if (localFilters.categories.length > 0) count += 1;
    return count;
  }, [localFilters]);

  const isDirty = activeFiltersCount > 0;

  const isChangedFromApplied = useMemo(() => {
    return JSON.stringify(localFilters) !== JSON.stringify(initialFilters);
  }, [localFilters, initialFilters]);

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
            {tSpec.has("filters_title")
              ? tSpec("filters_title")
              : tSpec("Search")}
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
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end mt-3">
                {/* 1. Search by event / course title */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    {tSpec("Search")}
                  </label>
                  <div className="relative">
                    <Search
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                    />
                    <input
                      placeholder={t("search_placeholder")}
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                      value={localFilters.search}
                      onChange={(e) =>
                        setLocalFilters({
                          ...localFilters,
                          search: e.target.value,
                        })
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && isChangedFromApplied) {
                          onApply(localFilters);
                        }
                      }}
                    />
                  </div>
                </div>

                {/* 2. Categories / specialties multi-select */}
                <div className="space-y-1.5">
                  <MultiSelect
                    label={tSpec("Category")}
                    options={categoryOptions}
                    selectedIds={localFilters.categories}
                    placeholder={t("all_categories")}
                    showSearch={true}
                    onChange={(ids) =>
                      setLocalFilters({ ...localFilters, categories: ids })
                    }
                  />
                </div>
              </div>

              {/* Action Footer */}
              <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  {isChangedFromApplied && (
                    <span className="inline-flex items-center gap-1.5 font-medium text-blue-600">
                      <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                      {tSpec.has("unsaved_changes")
                        ? tSpec("unsaved_changes")
                        : tSpec("apply filter")}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setLocalFilters(DEFAULT_EVENTS_FILTERS);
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
                    <span>{tSpec("Reset")}</span>
                  </button>

                  <motion.button
                    type="button"
                    whileTap={
                      isChangedFromApplied ? { scale: 0.96 } : undefined
                    }
                    onClick={() => onApply(localFilters)}
                    className={`inline-flex items-center gap-1.5 px-6 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all ${
                      isChangedFromApplied
                        ? "bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/20 hover:shadow-md hover:shadow-blue-600/30 cursor-pointer"
                        : "bg-slate-100 text-slate-400 cursor-not-allowed"
                    }`}
                    disabled={!isChangedFromApplied}
                  >
                    <Check size={15} />
                    <span>{tSpec("apply filter")}</span>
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
