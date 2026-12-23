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
import {
  Building2,
  UserCheck,
  Plus,
  Pencil,
  Trash2,
  ShieldAlert,
  CheckCircle2,
  Clock,
  PauseCircle,
  Ban,
} from "lucide-react";
import {
  DataTableColumn,
  DataTableFilterConfig,
} from "@/helper/types/dataTable";

import { ISpecialist } from "@/helper/types/specialist";
import {
  getSpecialists,
  deleteSpecialist,
  moderateSpecialist,
} from "@/helper/api/viewSpecialistData";
import { SpecialistForm } from "@/components/Administration/SpecialistForm/SpecialistForm";
import { useRouter } from "@/navigation";
import { refreshUserProfile } from "@/helper/api/viewProfileData";
import { useTranslations, useLocale } from "next-intl";
import type { Lang } from "@/helper/types/common";
import { ICategory } from "@/helper/types/category";
import { getServiceCategories } from "@/helper/api/viewServiceCategoriesData";

type ModerationStatus = "pending" | "approved" | "suspended" | "blacklisted";

interface ModerationMeta {
  checkedBy?: "blacklist" | "ai" | "admin" | "none";
  aiFlags?: string[];
  aiReason?: string;
  checkedAt?: string | null;
}

type ModeratedSpecialist = ISpecialist & {
  moderationStatus?: ModerationStatus;
  moderationMeta?: ModerationMeta;
  blacklistReason?: string;
};

const MODERATION_BADGE_STYLES: Record<ModerationStatus, string> = {
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  suspended: "bg-orange-50 text-orange-700 border-orange-200",
  blacklisted: "bg-rose-50 text-rose-700 border-rose-200",
};

export default function SpecialistsDashboardPage() {
  const [items, setItems] = useState<ModeratedSpecialist[]>([]);
  const [category, setCategory] = useState<ICategory[]>([]);
  const [isModalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ModeratedSpecialist | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [, setError] = useState("");
  const [userRole, setUserRole] = useState<string>("");

  // Moderation modal state (admin only)
  const [moderating, setModerating] = useState<ModeratedSpecialist | null>(
    null,
  );
  const [moderationReason, setModerationReason] = useState("");
  const [isModerating, setIsModerating] = useState(false);
  const [moderationFeedback, setModerationFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const router = useRouter();
  const token = Cookies.get("accessToken");
  const t = useTranslations("add_specialist");
  const locale = useLocale() as Lang;
  const isAdmin = userRole === "admin";

  useEffect(() => {
    const fetchProfile = async () => {
      setIsLoading(true);
      if (!token) return;
      try {
        const data = await refreshUserProfile(token);
        setUserRole(data.role);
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

  const openEdit = (item: ModeratedSpecialist) => {
    setEditing(item);
    setModalOpen(true);
  };

  const openModeration = (item: ModeratedSpecialist) => {
    setModerating(item);
    setModerationReason(
      item.moderationMeta?.aiReason || item.blacklistReason || "",
    );
    setModerationFeedback(null);
  };

  const handleModerate = async (nextStatus: ModerationStatus) => {
    if (!moderating) return;
    try {
      setIsModerating(true);
      setModerationFeedback(null);

      await moderateSpecialist(
        Cookies.get("accessToken"),
        moderating._id,
        nextStatus,
        moderationReason,
        `Статус змінено на "${nextStatus}"`,
      );

      setModerationFeedback({
        type: "ok",
        text: `Статус змінено на "${nextStatus}"`,
      });
      await fetchData();
      setModerating(null);
    } catch (e: unknown) {
      setModerationFeedback({
        type: "err",
        text: e instanceof Error ? e.message : "Помилка збереження",
      });
    } finally {
      setIsModerating(false);
    }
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

  const columns: DataTableColumn<ModeratedSpecialist>[] = useMemo(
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
      ...(isAdmin
        ? [
            {
              key: "moderation",
              header: "Moderation",
              sortValue: (s: ModeratedSpecialist) =>
                s.moderationStatus || "pending",
              render: (s: ModeratedSpecialist) => {
                const status: ModerationStatus =
                  s.moderationStatus || "pending";
                const reason =
                  s.moderationMeta?.aiReason || s.blacklistReason || "";

                return (
                  <div className="space-y-1 max-w-[180px]">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border uppercase tracking-wide ${MODERATION_BADGE_STYLES[status]}`}
                    >
                      {status}
                    </span>
                    {reason && (
                      <p
                        className="text-[11px] text-slate-500 line-clamp-2 leading-snug"
                        title={reason}
                      >
                        {reason}
                      </p>
                    )}
                  </div>
                );
              },
            },
          ]
        : []),
      {
        key: "actions",
        header: t("Actions"),
        headerClassName: "text-center w-14",
        className: "text-center align-middle w-14",
        render: (s) => (
          <div className="inline-flex flex-col items-center justify-center gap-1">
            {isAdmin && (
              <button
                type="button"
                onClick={() => openModeration(s)}
                disabled={isLoading}
                title="Moderation"
                aria-label="Moderation"
                className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-amber-50 text-amber-600 hover:bg-amber-500 hover:text-white disabled:opacity-40 transition cursor-pointer"
              >
                <ShieldAlert size={14} />
              </button>
            )}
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
    [t, locale, getCategoryTitle, isLoading, remove, isAdmin],
  );

  const tableFilters: DataTableFilterConfig<ModeratedSpecialist>[] = useMemo(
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
      ...(isAdmin
        ? [
            {
              key: "moderationStatus",
              label: "Moderation",
              options: [
                { value: "pending", label: "Pending" },
                { value: "approved", label: "Approved" },
                { value: "suspended", label: "Suspended" },
                { value: "blacklisted", label: "Blacklisted" },
              ],
              predicate: (row: ModeratedSpecialist, selected: string) =>
                (row.moderationStatus || "pending") === selected,
            },
          ]
        : []),
    ],
    [category, locale, t, isAdmin],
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

      {/* CREATE / EDIT MODAL */}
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

      {/* MODERATION MODAL (Admin only) */}
      <Dialog
        open={Boolean(moderating)}
        onOpenChange={(open) => {
          if (!open) setModerating(null);
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader
            onClose={() => setModerating(null)}
            closeTitle={t("Close without saving")}
          >
            <DialogTitle>
              Moderation:{" "}
              {moderating?.name?.[locale] ?? moderating?.name?.uk ?? ""}
            </DialogTitle>
          </DialogHeader>

          {moderating && (
            <div className="space-y-4 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-slate-900 font-extrabold text-xs uppercase tracking-wider">
                  <ShieldAlert size={16} className="text-blue-600" />
                  <span>Поточний статус</span>
                </div>

                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border uppercase tracking-wide ${
                    MODERATION_BADGE_STYLES[
                      moderating.moderationStatus || "pending"
                    ]
                  }`}
                >
                  {moderating.moderationStatus || "pending"}
                </span>
              </div>

              <div className="text-xs text-slate-600 space-y-1.5 bg-slate-50 border border-slate-200 rounded-2xl p-4">
                <p>
                  <span className="font-bold text-slate-800">Перевірив:</span>{" "}
                  <span className="font-mono">
                    {moderating.moderationMeta?.checkedBy || "none"}
                  </span>
                </p>

                {moderating.moderationMeta?.aiFlags &&
                  moderating.moderationMeta.aiFlags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="font-bold text-slate-800">
                        Прапорці:
                      </span>
                      {moderating.moderationMeta.aiFlags.map((flag) => (
                        <span
                          key={flag}
                          className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 font-mono text-[11px] font-bold"
                        >
                          {flag}
                        </span>
                      ))}
                    </div>
                  )}

                {(moderating.moderationMeta?.aiReason ||
                  moderating.blacklistReason) && (
                  <p className="pt-1">
                    <span className="font-bold text-slate-800">Причина:</span>{" "}
                    {moderating.moderationMeta?.aiReason ||
                      moderating.blacklistReason}
                  </p>
                )}

                {moderating.moderationMeta?.checkedAt && (
                  <p className="text-slate-400 pt-1">
                    Оновлено:{" "}
                    {new Date(
                      moderating.moderationMeta.checkedAt,
                    ).toLocaleString()}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Коментар / причина рішення
                </label>
                <textarea
                  rows={3}
                  value={moderationReason}
                  onChange={(e) => setModerationReason(e.target.value)}
                  placeholder="Вкажи причину відхилення або примітку для команди..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isModerating}
                  onClick={() => handleModerate("approved")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 size={14} />
                  <span>Approve</span>
                </button>

                <button
                  type="button"
                  disabled={isModerating}
                  onClick={() => handleModerate("pending")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  <Clock size={14} />
                  <span>Pending</span>
                </button>

                <button
                  type="button"
                  disabled={isModerating}
                  onClick={() => handleModerate("suspended")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  <PauseCircle size={14} />
                  <span>Suspend</span>
                </button>

                <button
                  type="button"
                  disabled={isModerating}
                  onClick={() => handleModerate("blacklisted")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  <Ban size={14} />
                  <span>Blacklist</span>
                </button>
              </div>

              {moderationFeedback && (
                <p
                  className={`text-xs font-bold ${
                    moderationFeedback.type === "ok"
                      ? "text-emerald-700"
                      : "text-rose-600"
                  }`}
                >
                  {moderationFeedback.text}
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
