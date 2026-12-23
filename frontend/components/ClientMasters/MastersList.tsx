"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { SearchX, RotateCcw } from "lucide-react";

import MastersFilter from "@/components/Masters/MastersFilter";
import MastersGrid from "@/components/Masters/MastersGrid";
import { MasterCardSkeleton } from "@/components/Masters/MasterCardSkeleton";
import {
  SpecialistSortTabs,
  SpecialistSortOption,
} from "@/components/Masters/SortTabs";
import { Pagination } from "@/components/Pagination/Pagination";
import { getPublicSpecialists } from "@/helper/api/getPublicData";
import { ISpecialist } from "@/helper/types/specialist";
import { onFetchError } from "@/lib/Messages/NotifyMessages";
import { PaginationProps } from "@/helper/types/pagination";
import LoadingMasters from "@/app/[locale]/masters/loading";
import Breadcrumbs from "../Breadcrumbs/Breadcrumbs";
import { IFilterState } from "@/helper/types/filterSearch";
import { setFilterCoordinates } from "@/lib/Utils/specialistMetrics";
import { RecentSpecialistsBar } from "@/components/Masters/RecentSpecialistsBar";

export default function MastersList() {
  const t = useTranslations("specialists");
  const router = useRouter();
  const searchParams = useSearchParams();

  const STORAGE_KEY = "masters_filter_settings";

  const [isLoading, setIsLoading] = useState(true);
  const [data, setData] = useState<{
    data: ISpecialist[];
    pagination: PaginationProps;
  }>({
    data: [],
    pagination: { totalPages: 0, currentPage: 1 },
  });

  // Read active sort from URL, default to "recommended"
  const rawSort = searchParams.get("sort");
  const currentSort: SpecialistSortOption =
    rawSort === "rating" || rawSort === "cheapest" ? rawSort : "recommended";

  const handleSortChange = useCallback(
    (newSort: SpecialistSortOption) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("sort", newSort);
      params.set("page", "1");
      router.push(`?${params.toString()}`);
    },
    [router, searchParams],
  );

  const handleApply = useCallback(
    (filters: IFilterState) => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(filters));

      const params = new URLSearchParams();
      if (filters.search) params.set("search", filters.search);
      if (filters.categories.length) {
        params.set("categories", filters.categories.join(","));
      }
      if (filters.languages?.length > 0) {
        params.set("languages", filters.languages.join(","));
      }
      if (filters.location) {
        const { lat, lng, address } = filters.location;

        if (lat != null && lng != null) {
          params.set("lat", lat.toString());
          params.set("lng", lng.toString());
          if (address) params.set("address", address);
          params.set("radius", filters.radius.toString());
        }
      }
      params.set("sort", currentSort);
      params.set("page", "1");
      router.push(`?${params.toString()}`);
    },
    [router, currentSort],
  );

  useEffect(() => {
    const hasParams = searchParams.toString().length > 0;
    const savedFilters = localStorage.getItem(STORAGE_KEY);

    if (!hasParams && savedFilters) {
      try {
        const filters: IFilterState = JSON.parse(savedFilters);
        handleApply(filters);
      } catch (e) {
        console.error("Error parsing saved filters", e);
      }
    }
  }, [handleApply, searchParams]);

  const currentFilters: IFilterState = {
    search: searchParams.get("search") || "",
    categories:
      searchParams.get("categories")?.split(",").filter(Boolean) || [],
    languages: searchParams.get("languages")?.split(",").filter(Boolean) || [],
    location: searchParams.get("lat")
      ? {
          address: searchParams.get("address") || "",
          lat: Number(searchParams.get("lat")),
          lng: Number(searchParams.get("lng")),
        }
      : null,
    radius: Number(searchParams.get("radius")) || 50,
  };

  useEffect(() => {
    const fetchMasters = async () => {
      try {
        setIsLoading(true);
        const params = {
          ...Object.fromEntries(searchParams.entries()),
          sort: currentSort,
        };
        const response = await getPublicSpecialists(params);
        setData(response);
      } catch (e) {
        onFetchError(t("Error loading data"));
        console.log(e);
      } finally {
        setIsLoading(false);
      }
    };
    fetchMasters();
  }, [searchParams, currentSort, t]);

  const handleReset = () => {
    localStorage.removeItem(STORAGE_KEY);
    setFilterCoordinates(null);
    router.push("/masters");
  };

  return (
    <Suspense fallback={<LoadingMasters />}>
      <section className="min-h-screen bg-slate-50/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <Breadcrumbs
            customLabels={{
              masters: t("Our specialists"),
            }}
          />

          <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900">
                {t("Our specialists")}
              </h1>
              <p className="mt-2 text-sm sm:text-base text-slate-500 max-w-2xl">
                {t("Choose a proven master in your field")}
              </p>
            </div>

            <SpecialistSortTabs
              value={currentSort}
              onChange={handleSortChange}
            />
          </div>

          <MastersFilter
            initialFilters={currentFilters}
            onApply={handleApply}
            onReset={handleReset}
          />

          {!isLoading && data.data.length > 0 && (
            <RecentSpecialistsBar specialists={data.data} />
          )}

          {isLoading ? (
            <div className="grid gap-6 items-stretch grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {[...Array(8)].map((_, i) => (
                <MasterCardSkeleton key={i} />
              ))}
            </div>
          ) : data.data.length > 0 ? (
            <>
              <MastersGrid filteredMasters={data.data} />
              <Pagination
                totalPages={data.pagination.totalPages}
                currentPage={
                  data.pagination.page ?? data.pagination.currentPage ?? 1
                }
              />
            </>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] px-6 py-16 text-center">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4">
                <SearchX size={28} />
              </div>
              <p className="text-base font-bold text-slate-800">
                {t("No masters found for your request")}
              </p>
              <button
                type="button"
                onClick={handleReset}
                className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-all shadow-sm shadow-blue-600/20 cursor-pointer"
              >
                <RotateCcw size={15} />
                <span>{t("Reset")}</span>
              </button>
            </div>
          )}
        </div>
      </section>
    </Suspense>
  );
}
