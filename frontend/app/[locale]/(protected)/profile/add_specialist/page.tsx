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
import Image from "next/image";
import Cookies from "js-cookie";
import { Building2, UserCheck, Plus, Pencil, Trash2 } from "lucide-react";
import {
  DataTableColumn,
  DataTableFilterConfig,
} from "@/helper/types/dataTable";

import { ISpecialist } from "@/helper/types/specialist";
import {
  getSpecialists,
  deleteSpecialist,
} from "@/helper/api/viewSpecialistData";
import { SpecialistForm } from "@/components/Administration/SpecialistForm/SpecialistForm";
import { useRouter } from "@/navigation";
import { refreshUserProfile } from "@/helper/api/viewProfileData";
import { useTranslations, useLocale } from "next-intl";
import type { Lang } from "@/helper/types/common";
import { ICategory } from "@/helper/types/category";
import { getServiceCategories } from "@/helper/api/viewServiceCategoriesData";

export default function SpecialistsDashboardPage() {
  const [items, setItems] = useState<ISpecialist[]>([]);
  const [category, setCategory] = useState<ICategory[]>([]);
  const [isModalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ISpecialist | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [, setError] = useState("");
  const router = useRouter();
  const token = Cookies.get("accessToken");
  const t = useTranslations("add_specialist");
  const locale = useLocale() as Lang;

  useEffect(() => {
    const fetchProfile = async () => {
      setIsLoading(true);
      if (!token) return;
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
  }, [router, token]);

  const fetchData = useCallback(async () => {
    const accessToken = Cookies.get("accessToken");
    if (!accessToken) return;

    try {
      setIsLoading(true);
      const [data, categoriesData] = await Promise.all([
        getSpecialists(accessToken),
        getServiceCategories(accessToken),
      ]);

      setItems(data);
      setCategory(categoriesData);
    } catch (error) {
      console.error("Failed to fetch data:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (item: ISpecialist) => {
    setEditing(item);
    setModalOpen(true);
  };

  const remove = useCallback(
    async (id?: string) => {
      if (!id) return;
      if (!confirm(t("Delete this specialist?"))) return;

      const accessToken = Cookies.get("accessToken");
      if (!accessToken) return;

      await deleteSpecialist(
        accessToken,
        id,
        t("Specialist deleted successfully"),
      );
      fetchData();
    },
    [fetchData, t],
  );

  const handleCloseWithoutSaving = () => {
    setModalOpen(false);
    setEditing(null);
  };

  const getCategoryTitle = useCallback(
    (catId?: string) => {
      if (!catId) return "—";
      const found = category.find((it) => it._id === catId);
      return found ? found.title[locale] || found.title.uk : catId;
    },
    [category, locale],
  );

  const columns: DataTableColumn<ISpecialist>[] = useMemo(
    () => [
      {
        key: "image",
        header: t("Image"),
        className: "w-16",
        render: (s) => (
          <div className="w-11 h-11 rounded-full overflow-hidden bg-slate-200 border border-slate-200 flex items-center justify-center shrink-0">
            {s.imageUrl ? (
              <Image
                src={s.imageUrl}
                width={44}
                height={44}
                alt={s.name?.[locale] ?? s.name?.uk ?? ""}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-xs font-bold text-slate-500">
                {(s.name?.[locale] || s.name?.uk || "?")
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
            )}
          </div>
        ),
      },
      {
        key: "name",
        header: t("Name"),
        sortValue: (s) => s.name?.[locale] ?? s.name?.uk ?? "",
        searchValue: (s) =>
          `${Object.values(s.name || {}).join(" ")} ${s.specialistCode || ""} ${s.companyDetails?.legalName || ""}`,
        render: (s) => (
          <div className="space-y-0.5">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <span>{s.name?.[locale] ?? s.name?.uk}</span>
              {s.entityType === "company" ? (
                <span
                  title={t("Company")}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-bold"
                >
                  <Building2 size={11} />
                  {t("Company")}
                </span>
              ) : (
                <span
                  title={t("Private specialist")}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-200/70 text-slate-700 text-[10px] font-semibold"
                >
                  <UserCheck size={11} />
                  {t("Private specialist")}
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500">
              {s.location?.city || s.location?.address || "—"}
              {s.specialistCode ? ` • ${s.specialistCode}` : ""}
            </div>
          </div>
        ),
      },
      {
        key: "specialty",
        header: t("Specialty"),
        sortValue: (s) => s.specialty?.[locale] ?? s.specialty?.uk ?? "",
        searchValue: (s) => Object.values(s.specialty || {}).join(" "),
        render: (s) => (
          <span className="text-slate-700 line-clamp-2 max-w-xs">
            {s.specialty?.[locale] ?? s.specialty?.uk ?? "—"}
          </span>
        ),
      },
      {
        key: "category",
        header: t("Category"),
        sortValue: (s) => getCategoryTitle(s.category),
        searchValue: (s) => {
          const main = getCategoryTitle(s.category);
          const extra = (s.secondaryCategories || [])
            .map((id) => getCategoryTitle(id))
            .join(" ");
          return `${main} ${extra}`;
        },
        render: (s) => {
          const mainLabel = getCategoryTitle(s.category);
          const extraCount = s.secondaryCategories?.length || 0;
          return (
            <div className="flex flex-wrap items-center gap-1">
              <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 text-xs font-semibold">
                {mainLabel}
              </span>
              {extraCount > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-slate-200 text-slate-700 text-xs font-bold">
                  +{extraCount}
                </span>
              )}
            </div>
          );
        },
      },
      {
        key: "rating",
        header: t("Rating"),
        sortValue: (s) => Number(s.rating ?? 0),
        render: (s) => (
          <div className="text-xs font-semibold text-slate-800 whitespace-nowrap">
            ★ {Number(s.rating ?? 0).toFixed(1)}
          </div>
        ),
      },
      {
        key: "isActive",
        header: t("Status"),
        sortValue: (s) => Boolean(s.isActive),
        render: (s) => (
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${
              s.isActive
                ? "bg-emerald-100 text-emerald-800"
                : "bg-slate-200 text-slate-600"
            }`}
          >
            {s.isActive ? "Active" : "Hidden"}
          </span>
        ),
      },
      {
        key: "actions",
        header: t("Actions"),
        headerClassName: "text-center w-14",
        className: "text-center align-middle w-14",
        render: (s) => (
          <div className="inline-flex flex-col items-center justify-center gap-1">
            <button
              type="button"
              onClick={() => openEdit(s)}
              disabled={isLoading}
              title={t("Edit")}
              aria-label={t("Edit")}
              className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white disabled:opacity-40 transition cursor-pointer"
            >
              <Pencil size={14} />
            </button>
            <button
              type="button"
              onClick={() => remove(s._id)}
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
    [t, locale, getCategoryTitle, isLoading, remove],
  );

  const tableFilters: DataTableFilterConfig<ISpecialist>[] = useMemo(
    () => [
      {
        key: "category",
        label: t("Category"),
        options: category.map((c) => ({
          value: c._id,
          label: c.title[locale] || c.title.uk,
        })),
        predicate: (row, selected) =>
          row.category === selected ||
          Boolean(row.secondaryCategories?.includes(selected)),
      },
      {
        key: "entityType",
        label: t("Entity Type"),
        options: [
          { value: "individual", label: t("Private specialist") },
          { value: "company", label: t("Company") },
        ],
        predicate: (row, selected) =>
          (row.entityType || "individual") === selected,
      },
      {
        key: "status",
        label: t("Status"),
        options: [
          { value: "active", label: t("Active") },
          { value: "hidden", label: t("Hidden") },
        ],
        predicate: (row, selected) =>
          selected === "active" ? Boolean(row.isActive) : !row.isActive,
      },
    ],
    [category, locale, t],
  );

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto">
      <Card>
        <CardContent className="space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                {t("Specialists")}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {t("Manage profiles of specialists and companies")}
              </p>
            </div>
          </div>

          <DataTable
            data={items}
            columns={columns}
            rowKey={(row) => row._id}
            isLoading={isLoading}
            defaultPageSize={15}
            filters={tableFilters}
            searchPlaceholder={t("Search by any parameter")}
            toolbarActions={
              <Button
                onClick={openCreate}
                className="inline-flex items-center gap-1.5"
              >
                <Plus size={16} />
                <span>{t("Add Specialist")}</span>
              </Button>
            }
          />
        </CardContent>
      </Card>

      {/* MODAL */}
      <Dialog
        open={isModalOpen}
        onOpenChange={setModalOpen}
        closeOnOverlayClick={false}
      >
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader
            onClose={handleCloseWithoutSaving}
            closeTitle={t("Close without saving")}
          >
            <DialogTitle>
              {editing ? t("Edit Specialist") : t("Create Specialist")}
            </DialogTitle>
          </DialogHeader>

          <SpecialistForm
            key={editing?._id || "new"}
            specialist={editing}
            token={token}
            category={category}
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
