"use client";

import { useTranslations } from "next-intl";

export type SpecialistSortOption = "recommended" | "rating" | "cheapest";

interface SpecialistSortTabsProps {
  value: SpecialistSortOption;
  onChange: (value: SpecialistSortOption) => void;
  labels?: {
    recommended?: string;
    rating?: string;
    cheapest?: string;
  };
}

export function SpecialistSortTabs({
  value,
  onChange,
  labels,
}: SpecialistSortTabsProps) {
  const t = useTranslations("masters");

  const options: { key: SpecialistSortOption; label: string }[] = [
    {
      key: "recommended",
      label:
        labels?.recommended ||
        (t.has("sort_recommended") ? t("sort_recommended") : "Recommended"),
    },
    {
      key: "rating",
      label:
        labels?.rating ||
        (t.has("sort_rating") ? t("sort_rating") : "Top Rated"),
    },
    {
      key: "cheapest",
      label:
        labels?.cheapest ||
        (t.has("sort_cheapest") ? t("sort_cheapest") : "Lowest Price"),
    },
  ];

  return (
    <div className="inline-flex w-fit p-1 bg-slate-200/70 rounded-xl">
      {options.map((opt) => (
        <button
          key={opt.key}
          type="button"
          onClick={() => onChange(opt.key)}
          className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
            value === opt.key
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
