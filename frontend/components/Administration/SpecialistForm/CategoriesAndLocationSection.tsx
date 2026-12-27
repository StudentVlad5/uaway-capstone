"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/UI/Input/Input";
import { LocationInput } from "@/components/UI/LocationAutocomplete/LocationInput";
import type { ICategory } from "@/helper/types/category";
import type { Lang } from "@/helper/types/common";
import type { ISpecialist } from "@/helper/types/specialist";

interface CategoriesAndLocationSectionProps {
  form: Partial<ISpecialist>;
  setForm: React.Dispatch<React.SetStateAction<Partial<ISpecialist>>>;
  category: ICategory[];
  locale: Lang;
  categoryInput: string;
  setCategoryInput: (value: string) => void;
  toggleSecondaryCategory: (catId: string) => void;
  setIsLocationSelected: (value: boolean) => void;
  errors: Record<string, string>;
  setErrors: React.Dispatch<React.SetStateAction<Record<string, string>>>;
}

export function CategoriesAndLocationSection({
  form,
  setForm,
  category,
  locale,
  categoryInput,
  setCategoryInput,
  toggleSecondaryCategory,
  setIsLocationSelected,
  errors,
  setErrors,
}: CategoriesAndLocationSectionProps) {
  const t = useTranslations("add_specialist");

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
        <div>
          <Input
            id="category"
            label={`${t("Category")} (${t("primary_category_note")}) *`}
            list="category-list"
            value={categoryInput}
            error={errors.category}
            onChange={(e) => {
              const value = e.target.value;
              setCategoryInput(value);
              const selected = category.find((c) =>
                Object.values(c.title).some((titleVal) => titleVal === value),
              );

              if (selected) {
                setForm((prev) => ({
                  ...prev,
                  category: selected._id,
                  secondaryCategories: (prev.secondaryCategories || []).filter(
                    (id) => id !== selected._id,
                  ),
                }));
              }
            }}
          />

          <datalist id="category-list">
            {category.map((c) => (
              <option key={c._id} value={c.title[locale] || c.title.uk} />
            ))}
          </datalist>
        </div>

        {category.length > 1 && (
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-2">
              {t("secondary_categories_label")}
            </label>
            <div className="flex flex-wrap gap-2">
              {category
                .filter((c) => c._id !== form.category)
                .map((cat) => {
                  const isSelected = (form.secondaryCategories || []).includes(
                    cat._id,
                  );
                  return (
                    <button
                      key={cat._id}
                      type="button"
                      onClick={() => toggleSecondaryCategory(cat._id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition cursor-pointer ${
                        isSelected
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      {isSelected && <Check size={13} />}
                      <span>{cat.title[locale] || cat.title.uk}</span>
                    </button>
                  );
                })}
            </div>
          </div>
        )}
      </div>

      <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100">
        <LocationInput
          label={t("City and Country")}
          value={form.location}
          error={errors.location}
          onChange={(locationValue) => {
            setForm((prev) => ({ ...prev, location: locationValue }));
            setIsLocationSelected(true);
            setErrors((prev) => ({ ...prev, location: "" }));
          }}
        />

        {!form.location?.lat && !errors.location && (
          <p className="text-[10px] text-blue-600 mt-1 italic">
            {t("map message")}
          </p>
        )}
      </div>
    </div>
  );
}
