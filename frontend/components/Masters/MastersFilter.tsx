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
import { ChevronDown } from "lucide-react";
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

  // Check if any filter differs from default state
  const isDirty = useMemo(() => {
    return (
      localFilters.search !== DEFAULT_STATE.search ||
      localFilters.categories.length !== 0 ||
      localFilters.location !== null ||
      localFilters.radius !== DEFAULT_STATE.radius ||
      localFilters.languages.length !== 0
    );
  }, [localFilters]);

  // Check if local changes differ from currently applied filters
  const isChangedFromApplied = useMemo(() => {
    return JSON.stringify(localFilters) !== JSON.stringify(initialFilters);
  }, [localFilters, initialFilters]);

  // Sync applied filter coordinates with external storage (sessionStorage)
  useEffect(() => {
    syncFilterLocation(initialFilters.location);
  }, [initialFilters.location, syncFilterLocation]);

  // Clear temporary filter coordinates when leaving the catalog page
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
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 mb-8 space-y-6">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
          >
            <div className="p-6 pt-0 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
                {/* 1. Search by name */}
                <div className="space-y-1">
                  <label className="text-sm font-bold text-gray-700">
                    {t("Search")}
                  </label>
                  <input
                    placeholder={t("master_name") + "..."}
                    className="w-full p-2 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                    value={localFilters.search}
                    onChange={(e) =>
                      setLocalFilters({
                        ...localFilters,
                        search: e.target.value,
                      })
                    }
                  />
                </div>

                {/* 2. Categories multi-select */}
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

                {/* 3. Location autocomplete */}
                <div className="space-y-1">
                  <LocationInput
                    label={t("Location")}
                    value={localFilters.location || undefined}
                    onChange={(val) =>
                      setLocalFilters({ ...localFilters, location: val })
                    }
                  />
                </div>

                {/* 4. Radius */}
                <div className="space-y-1 bg-gray-50 p-2 rounded-lg border border-gray-200">
                  <div className="flex justify-between items-center px-1">
                    <label className="text-xs font-bold text-gray-600">
                      {t("Radius")}
                    </label>
                    <span className="text-xs font-bold text-blue-600">
                      {localFilters.radius} {t("km")}
                    </span>
                  </div>
                  <input
                    title="distantion"
                    type="range"
                    min="5"
                    max="200"
                    step="5"
                    className="w-full h-1.5 bg-gray-300 rounded-lg appearance-none cursor-pointer accent-blue-600"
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
                  <LanguageSelect
                    selectedLanguages={localFilters.languages}
                    onChange={(langs) =>
                      setLocalFilters({ ...localFilters, languages: langs })
                    }
                  />
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Action buttons */}
      <div
        className={`flex gap-3 justify-end pt-2 ${isOpen ? "border-t border-gray-50" : ""}`}
      >
        <button
          type="button"
          onClick={() => {
            setLocalFilters(DEFAULT_STATE);
            setFilterCoordinates(null);
            onReset();
          }}
          disabled={!isDirty}
          className={`px-5 py-2 text-sm font-semibold transition-colors ${
            isDirty
              ? "text-red-500 hover:text-red-700 cursor-pointer"
              : "text-gray-400 cursor-not-allowed"
          }`}
        >
          {t("Reset")}
        </button>

        <motion.button
          type="button"
          onClick={() => {
            syncFilterLocation(localFilters.location);
            onApply(localFilters);
          }}
          animate={
            isChangedFromApplied ? { scale: [1, 1.05, 1] } : { scale: 1 }
          }
          transition={
            isChangedFromApplied
              ? { repeat: Infinity, duration: 1.5 }
              : { duration: 0 }
          }
          className={`px-8 py-2 text-sm font-extrabold rounded-xl transition-all shadow-lg ${
            isChangedFromApplied
              ? "bg-blue-600 hover:bg-blue-700 text-white shadow-blue-200 cursor-pointer"
              : "bg-gray-300 text-gray-500 cursor-not-allowed"
          }`}
          disabled={!isChangedFromApplied}
        >
          {t("apply filter")}
        </motion.button>

        <div
          className="p-4 flex justify-between items-center cursor-pointer hover:bg-gray-50 rounded-xl transition-colors"
          onClick={() => setIsOpen(!isOpen)}
        >
          <motion.div
            animate={{ rotate: isOpen ? 180 : 0 }}
            transition={{ duration: 0.3 }}
          >
            <ChevronDown size={20} />
          </motion.div>
        </div>
      </div>
    </div>
  );
}
