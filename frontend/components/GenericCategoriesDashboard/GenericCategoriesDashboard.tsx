"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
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
import Cookies from "js-cookie";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ICategory } from "@/helper/types/category";
import { CategoryForm } from "@/components/Administration/CategoryForm/categoryForm";
import { Lang } from "@/helper/types/common";

const LANGUAGES: Lang[] = ["uk", "en", "nl", "de", "pl"];

interface GenericCategoriesDashboardProps {
  title: string;
  categoryType?: "product" | "service" | "news";
  fetchFn: (token: string) => Promise<ICategory[]>;
  deleteFn: (
    token: string | undefined,
    id: string,
    successMessage?: string,
  ) => Promise<unknown>;
}

export default function GenericCategoriesDashboard({
  title,
  categoryType,
  fetchFn,
  deleteFn,
}: GenericCategoriesDashboardProps) {
  const [items, setItems] = useState<ICategory[]>([]);
  const [isModalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ICategory | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const locale = useLocale() as Lang;
  const t = useTranslations("profile");
  const token = Cookies.get("accessToken");

  const fetchData = useCallback(async () => {
    const accessToken = Cookies.get("accessToken");
    if (!accessToken) return;

    setIsLoading(true);
    try {
      const res = await fetchFn(accessToken);
      setItems(Array.isArray(res) ? res : []);
    } catch (err) {
      console.error("Failed to fetch categories:", err);
    } finally {
      setIsLoading(false);
    }
  }, [fetchFn]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (cat: ICategory) => {
    setEditing(cat);
    setModalOpen(true);
  };

  const handleCloseWithoutSaving = () => {
    setModalOpen(false);
    setEditing(null);
  };

  const handleDelete = useCallback(
    async (id?: string) => {
      if (!id) return;
      if (!confirm(t("Delete category?"))) return;

      const accessToken = Cookies.get("accessToken");
      if (!accessToken) return;

      try {
        await deleteFn(accessToken, id, t("category_deleted_success"));
        fetchData();
      } catch (err) {
        console.error("Failed to delete category:", err);
      }
    },
    [t, deleteFn, fetchData],
  );

  const isTranslationComplete = useCallback((cat: ICategory) => {
    return LANGUAGES.every((lang) => Boolean(cat.title?.[lang]?.trim()));
  }, []);

  const columns: DataTableColumn<ICategory>[] = useMemo(
    () => [
      {
        key: "title",
        header: `${t("Name")} (${locale.toUpperCase()})`,
        sortValue: (cat) => cat.title?.[locale] || cat.title?.uk || "",
        searchValue: (cat) => Object.values(cat.title || {}).join(" "),
        render: (cat) => (
          <div className="font-semibold text-slate-900">
            {cat.title?.[locale] || cat.title?.uk || "—"}
          </div>
        ),
      },
      {
        key: "translations",
        header: t("translations_status"),
        headerClassName: "text-center",
        className: "text-center whitespace-nowrap",
        sortValue: (cat) =>
          LANGUAGES.filter((l) => Boolean(cat.title?.[l]?.trim())).length,
        render: (cat) => {
          const filled = LANGUAGES.filter((l) =>
            Boolean(cat.title?.[l]?.trim()),
          );
          const complete = filled.length === LANGUAGES.length;
          return (
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold ${
                complete
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-800"
              }`}
            >
              {filled.length} / {LANGUAGES.length}
            </span>
          );
        },
      },
      {
        key: "actions",
        header: t("actions"),
        headerClassName: "text-center w-14",
        className: "text-center align-middle w-14",
        render: (cat) => (
          <div className="inline-flex flex-col items-center justify-center gap-1">
            <button
              type="button"
              onClick={() => openEdit(cat)}
              disabled={isLoading}
              title={t("edit")}
              aria-label={t("edit")}
              className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white disabled:opacity-40 transition cursor-pointer"
            >
              <Pencil size={14} />
            </button>
            <button
              type="button"
              onClick={() => handleDelete(cat._id)}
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
    [t, locale, isLoading, handleDelete],
  );

  // Filter by translation completeness
  const tableFilters: DataTableFilterConfig<ICategory>[] = useMemo(
    () => [
      {
        key: "translation_status",
        label: t("translations_status"),
        options: [
          { value: "complete", label: t("translation_complete_filter") },
          { value: "incomplete", label: t("translation_incomplete_filter") },
        ],
        predicate: (row, selected) =>
          selected === "complete"
            ? isTranslationComplete(row)
            : !isTranslationComplete(row),
      },
    ],
    [t, isTranslationComplete],
  );

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto w-full">
      <Card>
        <CardContent className="p-6 space-y-5">
          <div className="flex flex-wrap justify-between items-center gap-4">
            <h1 className="text-2xl font-bold text-slate-900">
              {title}: {items.length}
            </h1>
          </div>

          <DataTable
            data={items}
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
                <span>{t("Add a category")}</span>
              </Button>
            }
          />
        </CardContent>
      </Card>

      {/* Create / Edit Category Modal */}
      <Dialog
        open={isModalOpen}
        onOpenChange={setModalOpen}
        closeOnOverlayClick={false}
      >
        <DialogContent className="w-full max-w-2xl flex flex-col">
          <DialogHeader
            className="shrink-0"
            onClose={handleCloseWithoutSaving}
            closeTitle={t("close_without_saving")}
          >
            <DialogTitle>
              {editing ? t("edit") : t("Create")} {t("category")}
            </DialogTitle>
          </DialogHeader>
          <CategoryForm
            key={editing?._id || `new-cat-${categoryType || "default"}`}
            type={categoryType}
            category={editing}
            token={token}
            onCancel={handleCloseWithoutSaving}
            onSaved={() => {
              setModalOpen(false);
              setEditing(null);
              fetchData();
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
