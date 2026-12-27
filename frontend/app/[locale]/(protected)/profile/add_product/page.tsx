"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Card, CardContent } from "@/components/UI/Card/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/UI/Dialog/dialog";
import { Button } from "@/components/UI/Button/Button";
import { DataTable } from "@/components/UI/DataTable/DataTable";
import {
  DataTableColumn,
  DataTableFilterConfig,
} from "@/helper/types/dataTable";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { checkToken } from "@/helper/api/checkToken";
import { useRouter } from "@/navigation";
import { refreshUserProfile } from "@/helper/api/viewProfileData";
import Cookies from "js-cookie";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { ProductForm } from "@/components/Administration/ProductForm/ProductForm";
import { IProduct } from "@/components/Administration/types";
import { DeleteDataProduct, getProducts } from "@/helper/api/viewProductData";
import { getProductCategories } from "@/helper/api/viewProductCategoriesData";
import { ICategory } from "@/helper/types/category";
import type { Lang } from "@/helper/types/common";

export default function ProductsDashboardPage() {
  const [products, setProducts] = useState<IProduct[]>([]);
  const [categoriesList, setCategoriesList] = useState<ICategory[]>([]);
  const [totalItems, setTotalItems] = useState(0);

  const [isModalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<IProduct | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [, setError] = useState("");
  const router = useRouter();
  const t = useTranslations("profile");
  const locale = useLocale() as Lang;

  // Verify user role and access permissions
  useEffect(() => {
    const fetchProfile = async () => {
      setIsLoading(true);
      const token = checkToken(router);
      try {
        const data = await refreshUserProfile(token);
        if (data.role !== "seller" && data.role !== "admin") {
          router.push("/profile");
        }
      } catch (err: unknown) {
        if (err instanceof Error) setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };
    fetchProfile();
  }, [router]);

  // Fetch products and product categories
  const fetchData = useCallback(async () => {
    const token = Cookies.get("accessToken");
    if (!token) return;

    try {
      setIsLoading(true);
      const [productsData, catsData] = await Promise.all([
        getProducts<{ items?: IProduct[]; total?: number } | IProduct[]>(
          token,
          1,
          "",
          "",
          "",
          "",
          1000,
        ),
        getProductCategories(token),
      ]);

      if (catsData) setCategoriesList(catsData);
      if (catsData) setCategoriesList(catsData);
      if (Array.isArray(productsData)) {
        setProducts(productsData);
        setTotalItems(productsData.length);
      } else if (productsData?.items) {
        setProducts(productsData.items);
        setTotalItems(productsData.total ?? productsData.items.length);
      }
    } catch (err) {
      console.error("Failed to fetch products data:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const deleteItem = useCallback(
    async (p: IProduct) => {
      if (!confirm(t("Видалити цей товар?"))) return;
      const token = checkToken(router);
      try {
        if (p._id) {
          const res = await DeleteDataProduct(token, p._id);
          if (res.success) {
            fetchData();
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error) setError(err.message);
      }
    },
    [router, t, fetchData],
  );

  const openEdit = (p: IProduct) => {
    setEditingProduct(p);
    setModalOpen(true);
  };

  const openCreate = () => {
    setEditingProduct(null);
    setModalOpen(true);
  };

  const handleCloseWithoutSaving = () => {
    setModalOpen(false);
    setEditingProduct(null);
  };

  const handleFormSave = () => {
    setModalOpen(false);
    setEditingProduct(null);
    fetchData();
  };

  // Resolve localized category title by category ID
  const getCategoryTitle = useCallback(
    (catId?: string) => {
      if (!catId) return "—";
      const found = categoriesList.find((c) => c._id === catId);
      return found ? found.title[locale] || found.title.uk : catId;
    },
    [categoriesList, locale],
  );

  const columns: DataTableColumn<IProduct>[] = useMemo(
    () => [
      {
        key: "image",
        header: t("image"),
        className: "w-16",
        render: (p) => (
          <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-200 border border-slate-200 flex items-center justify-center shrink-0">
            {p.images?.[0] ? (
              <Image
                src={p.images[0]}
                width={48}
                height={48}
                alt={p.title?.[locale] || p.title?.uk || "Product"}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-xs font-bold text-slate-500">
                {(p.title?.[locale] || p.title?.uk || "?")
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
            )}
          </div>
        ),
      },
      {
        key: "title",
        header: t("title_uk"),
        sortValue: (p) => p.title?.[locale] || p.title?.uk || "",
        searchValue: (p) => Object.values(p.title || {}).join(" "),
        render: (p) => (
          <div className="font-semibold text-slate-900 line-clamp-2 max-w-xs">
            {p.title?.[locale] || p.title?.uk || "—"}
          </div>
        ),
      },
      {
        key: "category",
        header: t("category"),
        sortValue: (p) => getCategoryTitle(p.category),
        searchValue: (p) => getCategoryTitle(p.category),
        render: (p) => (
          <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 text-xs font-semibold">
            {getCategoryTitle(p.category)}
          </span>
        ),
      },
      {
        key: "price",
        header: t("price"),
        sortValue: (p) => Number(p.price ?? 0),
        render: (p) => (
          <span className="font-bold text-slate-900 whitespace-nowrap">
            €{p.price}
          </span>
        ),
      },
      {
        key: "location",
        header: t("location"),
        sortValue: (p) => p.location?.address || "",
        searchValue: (p) => p.location?.address || "",
        render: (p) => (
          <span className="text-xs text-slate-600 line-clamp-2 max-w-xs">
            {p.location?.address || "—"}
          </span>
        ),
      },
      {
        key: "status",
        header: t("status"),
        sortValue: (p) => p.status || "",
        render: (p) => {
          const statusClasses =
            p.status === "active"
              ? "bg-emerald-100 text-emerald-800"
              : p.status === "blocked"
                ? "bg-red-100 text-red-800"
                : "bg-slate-200 text-slate-700";

          return (
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${statusClasses}`}
            >
              {p.status}
            </span>
          );
        },
      },
      {
        key: "actions",
        header: t("actions"),
        headerClassName: "text-center w-14",
        className: "text-center align-middle w-14",
        render: (p) => (
          <div className="inline-flex flex-col items-center justify-center gap-1">
            <button
              type="button"
              onClick={() => openEdit(p)}
              disabled={isLoading}
              title={t("edit")}
              aria-label={t("edit")}
              className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white disabled:opacity-40 transition cursor-pointer"
            >
              <Pencil size={14} />
            </button>
            <button
              type="button"
              onClick={() => deleteItem(p)}
              disabled={isLoading}
              title={t("delete")}
              aria-label={t("delete")}
              className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-red-50 text-red-600 hover:bg-red-600 hover:text-white disabled:opacity-40 transition cursor-pointer"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ),
      },
    ],
    [locale, t, getCategoryTitle, isLoading, deleteItem],
  );

  // Dropdown filters inside the collapsible DataTable filter bar
  const tableFilters: DataTableFilterConfig<IProduct>[] = useMemo(
    () => [
      {
        key: "category",
        label: t("category"),
        options: categoriesList.map((c) => ({
          value: c._id,
          label: c.title[locale] || c.title.uk,
        })),
        predicate: (row, selected) => row.category === selected,
      },
      {
        key: "status",
        label: t("status"),
        options: [
          { value: "active", label: t("status_active") },
          { value: "archived", label: t("status_archived") },
          { value: "blocked", label: t("status_blocked") },
        ],
        predicate: (row, selected) => row.status === selected,
      },
    ],
    [categoriesList, locale, t],
  );

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto w-full">
      <Card>
        <CardContent className="p-6 space-y-5">
          <div className="flex flex-wrap justify-between items-center gap-4">
            <h1 className="text-2xl font-bold text-slate-900">
              {t("products")}: {totalItems}
            </h1>
          </div>

          <DataTable
            data={products}
            columns={columns}
            rowKey={(row) => row._id || String(Math.random())}
            isLoading={isLoading}
            defaultPageSize={15}
            filters={tableFilters}
            searchPlaceholder={t("search_placeholder")}
            toolbarActions={
              <Button
                onClick={openCreate}
                className="inline-flex items-center gap-1.5"
              >
                <Plus size={16} />
                <span>{t("add_product")}</span>
              </Button>
            }
          />
        </CardContent>
      </Card>

      {/* Create / Edit Product Modal */}
      <Dialog
        open={isModalOpen}
        onOpenChange={setModalOpen}
        closeOnOverlayClick={false}
      >
        <DialogContent className="max-w-2xl max-h-[95vh] overflow-y-auto">
          <DialogHeader onClose={handleCloseWithoutSaving}>
            <DialogTitle className="text-xl">
              {editingProduct ? t("edit_product") : t("create_product")}
            </DialogTitle>
          </DialogHeader>

          <ProductForm
            key={editingProduct?._id || "new-product"}
            product={editingProduct}
            onClose={handleFormSave}
            categories={categoriesList}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
