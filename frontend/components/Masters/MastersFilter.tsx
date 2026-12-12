"use client";

import {
  getPublickServiceCategories,
  getPublicProductsCategories,
} from "@/helper/api/getPublicData";
import { ICategory } from "@/helper/types/category";
import { Lang } from "@/helper/types/common";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useMemo } from "react";
import { LocationInput } from "../UI/LocationAutocomplete/LocationInput";
import { motion, AnimatePresence } from "framer-motion";
import LanguageSelect from "../LanguageSelect/LanguageSelect";
import { ChevronDown } from "lucide-react";
import { IFilterState, MastersFilterProps } from "@/helper/types/filterSearch";
import MultiSelect from "../UI/MultiSelect/MultiSelect";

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

  // Локальний стан для всіх полів фільтра
  const [localFilters, setLocalFilters] =
    useState<IFilterState>(initialFilters);
  const [categories, setCategories] = useState<ICategory[]>([]);
  const [isOpen, setIsOpen] = useState(true);

  // Це для кнопки "Скинути все"
  const isDirty = useMemo(() => {
    const checkDirty = (current: IFilterState) => {
      return (
        current.search !== DEFAULT_STATE.search ||
        current.categories.length !== 0 ||
        current.location !== null ||
        current.radius !== DEFAULT_STATE.radius ||
        current.languages.length !== 0
      );
    };
    return checkDirty(localFilters);
  }, [localFilters]);

  // Це для анімації кнопки "Показати результати"
  const isChangedFromApplied = useMemo(() => {
    return JSON.stringify(localFilters) !== JSON.stringify(initialFilters);
  }, [localFilters, initialFilters]);
  useEffect(() => {
    setLocalFilters(initialFilters);
  }, [initialFilters]);

  const categoryOptions = useMemo(
    () => categories.map((c) => ({ id: c._id, label: c.title[locale] })),
    [categories, locale],
  );

  useEffect(() => {
    const fetchCategory = async () => {
      try {
        let data = null;
        if (type === "products") {
          data = await getPublicProductsCategories();
        } else {
          data = await getPublickServiceCategories();
        }
        setCategories(data);
      } catch (error) {
        console.error("Failed to fetch data:", error);
      }
    };
    fetchCategory();
  }, []);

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
                {/* 1. Пошук за ім'ям */}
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

                {/* 2. Мульти-селект категорій */}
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

                {/* 4. Локація */}
                <div className="space-y-1">
                  <LocationInput
                    label={t("Location")}
                    value={localFilters.location || undefined}
                    onChange={(val) =>
                      setLocalFilters({ ...localFilters, location: val })
                    }
                  />
                </div>

                {/* 5. Радіус */}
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

                {/* 3. Мова */}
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
        )}{" "}
      </AnimatePresence>
      {/* Кнопки керування */}
      <div
        className={`flex gap-3 justify-end pt-2 ${isOpen && "border-t border-gray-50"}`}
      >
        <button
          type="button"
          onClick={() => {
            setLocalFilters(initialFilters);
            onReset();
          }}
          disabled={!isDirty}
          className={`px-5 py-2 text-sm font-semibold transition-colors
    ${
      isDirty
        ? "text-red-500 hover:text-red-700"
        : "text-gray-400 cursor-not-allowed"
    }
  `}
        >
          {t("Reset")}
        </button>
        <motion.button
          type="button"
          onClick={() => {
            console.log("Sending to backend:", localFilters);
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
          className={`px-8 py-2 text-sm font-extrabold rounded-xl transition-all shadow-lg
    ${
      isChangedFromApplied
        ? "bg-blue-600 hover:bg-blue-700 text-white shadow-blue-200"
        : "bg-gray-300 text-gray-500 cursor-not-allowed"
    }
  `}
          disabled={!isChangedFromApplied}
        >
          {t("apply filter")}
        </motion.button>
        <div
          className="p-4 flex justify-between items-center cursor-pointer hover:bg-gray-50 transition-colors"
          onClick={() => setIsOpen(!isOpen)}
        >
          <motion.div
            animate={{ rotate: isOpen ? 180 : 0 }}
            transition={{ duration: 0.3 }}
          >
            <ChevronDown size={20} />
          </motion.div>

          {/* Маленька підказка, якщо фільтр згорнутий, а зміни є */}
          {/* {!isOpen && isDirty && (
            <span className="text-xs bg-blue-100 text-blue-600 px-2 py-1 rounded-full">
              {t("active_filters_hint")}
            </span>
          )} */}
        </div>
      </div>
    </div>
  );
}
