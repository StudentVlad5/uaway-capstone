"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { ProductCard } from "@/components/Products/ProductCard";
import { Pagination } from "@/components/Pagination/Pagination";
import Breadcrumbs from "../Breadcrumbs/Breadcrumbs";
import MastersFilter from "../Masters/MastersFilter";

import { getPublicProductssWithLimits } from "@/helper/api/getPublicData";
import { IProduct } from "@/helper/types/product";
import { onFetchError } from "@/lib/Messages/NotifyMessages";
import { IFilterState } from "@/helper/types/filterSearch";

const ProductsList = () => {
  const t = useTranslations("products");
  const router = useRouter();
  const searchParams = useSearchParams();

  const STORAGE_KEY = "products_filter_settings";
  const ITEMS_PER_PAGE = 8;

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<IProduct[]>([]);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
  });

  // 1. Обробка застосування фільтрів
  const handleApply = useCallback(
    (filters: IFilterState) => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(filters));

      const params = new URLSearchParams();
      if (filters.search) params.set("search", filters.search);
      if (filters.categories.length)
        params.set("categories", filters.categories.join(","));

      if (filters.location) {
        const { lat, lng, address } = filters.location;
        if (lat != null && lng != null) {
          params.set("lat", lat.toString());
          params.set("lng", lng.toString());
          if (address) params.set("address", address);
          params.set("radius", filters.radius.toString());
        }
      }

      params.set("page", "1");
      router.push(`?${params.toString()}`);
    },
    [router],
  );

  // 2. Відновлення фільтрів з LocalStorage при першому заході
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

  // 3. Отримання поточних фільтрів з URL для передачі в компонент
  const currentFilters: IFilterState = {
    search: searchParams.get("search") || "",
    categories:
      searchParams.get("categories")?.split(",").filter(Boolean) || [],
    location: searchParams.get("lat")
      ? {
          address: searchParams.get("address") || "",
          lat: Number(searchParams.get("lat")),
          lng: Number(searchParams.get("lng")),
        }
      : null,
    radius: Number(searchParams.get("radius")) || 50,
    languages: [],
  };

  // 4. Завантаження даних
  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      try {
        const params = Object.fromEntries(searchParams.entries());
        // Додаємо ліміт до параметрів запиту
        const res = await getPublicProductssWithLimits(params);

        if (res && res.data) {
          setData(res.data);
          setPagination({
            currentPage: res.pagination.page,
            totalPages: res.pagination.totalPages,
          });
        } else if (Array.isArray(res)) {
          setData(res);
        }
      } catch (error) {
        onFetchError(t("Error loading products"));
        console.error("Error fetching products:", error);
      } finally {
        setLoading(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    };

    fetchProducts();
  }, [searchParams, t]);

  const handleReset = () => {
    router.push("/products");
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <div className="container min-h-screen max-w-7xl mx-auto px-4 py-10">
      <Breadcrumbs
        customLabels={{
          products: t("Our products"),
        }}
      />

      <div className="mb-10">
        <h1 className="text-3xl md:text-4xl font-bold text-black">
          {t("Our products")}
        </h1>
        <p className="mt-2 text-gray-600 max-w-xl">
          {t("Choose high-quality products from trusted sellers")}
        </p>
      </div>

      <MastersFilter
        initialFilters={currentFilters}
        onApply={handleApply}
        onReset={handleReset}
        type="products"
      />

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 animate-pulse mt-8">
          {[...Array(ITEMS_PER_PAGE)].map((_, i) => (
            <div key={i} className="h-80 bg-gray-200 rounded-xl" />
          ))}
        </div>
      ) : data.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-8">
            {data.map((product: IProduct) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>

          <div className="mt-10">
            <Pagination
              currentPage={pagination.currentPage}
              totalPages={pagination.totalPages}
            />
          </div>
        </>
      ) : (
        <div className="text-center py-20 text-gray-500">
          {t("No products found for your request")}
        </div>
      )}
    </div>
  );
};

// Огортаємо в Suspense через використання useSearchParams
export default function ProductsListWithSuspense() {
  return (
    <Suspense
      fallback={
        <div className="container mx-auto p-10 text-center">Loading...</div>
      }
    >
      <ProductsList />
    </Suspense>
  );
}
