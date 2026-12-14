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
import Image from "next/image";
import Cookies from "js-cookie";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "@/navigation";
import { useTranslations, useLocale } from "next-intl";

import { INews } from "@/helper/types/news";
import { getNews, deleteNews } from "@/helper/api/viewNewsData";
import { refreshUserProfile } from "@/helper/api/viewProfileData";
import { NewsForm } from "@/components/Administration/NewsForm/NewsForm";
import { formatDateDMY } from "@/lib/FormatDateDMY/formatDateDMY";
import type { Lang } from "@/helper/types/common";

export default function NewsDashboardPage() {
  const [items, setItems] = useState<INews[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [isModalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<INews | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const router = useRouter();
  const token = Cookies.get("accessToken");
  const t = useTranslations("news_admin");
  const locale = useLocale() as Lang;

  // Load user role and all news articles for client-side DataTable
  const fetchData = useCallback(async () => {
    const accessToken = Cookies.get("accessToken");
    if (!accessToken) {
      router.push("/login");
      return;
    }

    try {
      setIsLoading(true);
      const [profile, newsData] = await Promise.all([
        refreshUserProfile(accessToken),
        getNews(accessToken),
      ]);

      if (profile?.role !== "seller" && profile?.role !== "admin") {
        router.push("/profile");
        return;
      }

      const loadedNews = Array.isArray(newsData)
        ? newsData
        : newsData?.news || [];
      setItems(loadedNews);
      setTotalItems(newsData?.total ?? loadedNews.length);
    } catch (err) {
      console.error("Failed to fetch news dashboard data:", err);
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (item: INews) => {
    setEditing(item);
    setModalOpen(true);
  };

  const handleCloseWithoutSaving = () => {
    setModalOpen(false);
    setEditing(null);
  };

  const remove = useCallback(
    async (id?: string) => {
      if (!id || !confirm(t("Are you sure?"))) return;
      const accessToken = Cookies.get("accessToken");
      if (!accessToken) return;

      try {
        await deleteNews(accessToken, id, t("deleted_success"));
        fetchData();
      } catch (err) {
        console.error("Failed to delete news article:", err);
      }
    },
    [t, fetchData],
  );

  // Extract unique localized categories for dropdown filter
  const uniqueCategories = useMemo(() => {
    const map = new Map<string, string>();
    items.forEach((item) => {
      const key = item.category?.uk || item.category?.[locale];
      const label = item.category?.[locale] || item.category?.uk;
      if (key && label) {
        map.set(key, label);
      }
    });
    return Array.from(map.entries()).map(([value, label]) => ({
      value,
      label,
    }));
  }, [items, locale]);

  const columns: DataTableColumn<INews>[] = useMemo(
    () => [
      {
        key: "date",
        header: t("Date"),
        sortValue: (news) =>
          news.date ? new Date(news.date).toISOString().slice(0, 10) : "",
        searchValue: (news) => formatDateDMY(news.date),
        render: (news) => (
          <span className="font-semibold text-slate-900 whitespace-nowrap">
            {formatDateDMY(news.date)}
          </span>
        ),
      },
      {
        key: "image",
        header: t("Image"),
        className: "w-20",
        render: (news) => {
          const titleText = news.title?.[locale] || news.title?.uk || "News";
          return (
            <div className="w-14 h-10 rounded-lg overflow-hidden bg-slate-200 border border-slate-200 flex items-center justify-center shrink-0">
              {news.imageUrl ? (
                <Image
                  src={news.imageUrl}
                  width={56}
                  height={40}
                  alt={titleText}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xs font-bold text-slate-500">
                  {titleText.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
          );
        },
      },
      {
        key: "title",
        header: t("Title"),
        sortValue: (news) => news.title?.[locale] || news.title?.uk || "",
        searchValue: (news) =>
          `${Object.values(news.title || {}).join(" ")} ${news.slug || ""}`,
        render: (news) => (
          <div className="max-w-sm">
            <div className="font-semibold text-slate-900 line-clamp-2">
              {news.title?.[locale] || news.title?.uk || "—"}
            </div>
            {news.slug && (
              <div className="text-[11px] text-slate-400 truncate">
                /{news.slug}
              </div>
            )}
          </div>
        ),
      },
      {
        key: "category",
        header: t("Category"),
        sortValue: (news) => news.category?.[locale] || news.category?.uk || "",
        searchValue: (news) => Object.values(news.category || {}).join(" "),
        render: (news) => (
          <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 text-xs font-semibold whitespace-nowrap">
            {news.category?.[locale] || news.category?.uk || t("No category")}
          </span>
        ),
      },
      {
        key: "status",
        header: t("Status"),
        headerClassName: "text-center",
        className: "text-center whitespace-nowrap",
        sortValue: (news) => (news.isActive ? 1 : 0),
        render: (news) =>
          news.isActive ? (
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold">
              ● {t("Active")}
            </span>
          ) : (
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 text-xs font-semibold">
              ○ {t("Draft")}
            </span>
          ),
      },
      {
        key: "actions",
        header: t("Actions"),
        headerClassName: "text-center w-14",
        className: "text-center align-middle w-14",
        render: (news) => (
          <div className="inline-flex flex-col items-center justify-center gap-1">
            <button
              type="button"
              onClick={() => openEdit(news)}
              disabled={isLoading}
              title={t("Edit")}
              aria-label={t("Edit")}
              className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white disabled:opacity-40 transition cursor-pointer"
            >
              <Pencil size={14} />
            </button>
            <button
              type="button"
              onClick={() => remove(news._id)}
              disabled={isLoading}
              title={t("Delete")}
              aria-label={t("Delete")}
              className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-red-50 text-red-600 hover:bg-red-600 hover:text-white disabled:opacity-40 transition cursor-pointer"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ),
      },
    ],
    [t, locale, isLoading, remove],
  );

  // Dropdown filters inside the collapsible DataTable filter bar
  const tableFilters: DataTableFilterConfig<INews>[] = useMemo(
    () => [
      {
        key: "status",
        label: t("Status"),
        options: [
          { value: "active", label: t("Active") },
          { value: "draft", label: t("Draft") },
        ],
        predicate: (row, selected) =>
          selected === "active" ? Boolean(row.isActive) : !row.isActive,
      },
      {
        key: "category",
        label: t("Category"),
        options: uniqueCategories,
        predicate: (row, selected) =>
          (row.category?.uk || row.category?.[locale]) === selected,
      },
    ],
    [t, uniqueCategories, locale],
  );

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto w-full">
      <Card>
        <CardContent className="p-6 space-y-5">
          <div className="flex flex-wrap justify-between items-center gap-4">
            <h1 className="text-2xl font-bold text-slate-900">
              {t("Manage News")}: {totalItems}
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
                <span>{t("Add News Article")}</span>
              </Button>
            }
          />
        </CardContent>
      </Card>

      {/* Create / Edit News Article Modal */}
      <Dialog
        open={isModalOpen}
        onOpenChange={setModalOpen}
        closeOnOverlayClick={false}
      >
        <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col">
          <DialogHeader
            className="shrink-0"
            onClose={handleCloseWithoutSaving}
            closeTitle={t("close_without_saving")}
          >
            <DialogTitle>
              {editing ? t("Edit News Article") : t("Create News Article")}
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto pr-2">
            <NewsForm
              key={editing?._id || "new-news"}
              initialData={editing}
              token={token}
              onCancel={handleCloseWithoutSaving}
              onSaved={() => {
                setModalOpen(false);
                setEditing(null);
                fetchData();
              }}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
