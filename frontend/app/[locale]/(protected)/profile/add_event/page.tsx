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
import { Plus, Pencil } from "lucide-react";
import { getEvents } from "@/helper/api/viewEventsData";
import { EventForm } from "@/components/Administration/EventForm/EventForm";
import { useLocale, useTranslations } from "next-intl";
import { IEvent } from "@/helper/types/event";
import { getCategories } from "@/helper/api/viewNewsCategoriesData";
import { refreshUserProfile } from "@/helper/api/viewProfileData";
import { getSpecialists } from "@/helper/api/viewSpecialistData";
import { ITranslatableString } from "@/helper/types/category";
import { useRouter } from "@/navigation";

export default function EventsDashboardPage() {
  const [items, setItems] = useState<IEvent[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [isModalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<IEvent | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const locale = useLocale();
  const currentLocale = locale as keyof ITranslatableString;
  const router = useRouter();
  const token = Cookies.get("accessToken");

  const [categories, setCategories] = useState<
    { _id: string; title: string | ITranslatableString }[]
  >([]);
  const [specialists, setSpecialists] = useState<
    { _id: string; name: string | ITranslatableString }[]
  >([]);
  const [userRole, setUserRole] = useState<string>("");

  const t = useTranslations("profile");

  // Helper to resolve localized string or plain string
  const resolveLocalizedText = useCallback(
    (value?: string | Partial<ITranslatableString>): string => {
      if (!value) return "";
      if (typeof value === "string") return value;
      return value[currentLocale] || value.uk || Object.values(value)[0] || "";
    },
    [currentLocale],
  );

  // Load categories, user profile/role, specialists, and all events for client-side DataTable
  const fetchData = useCallback(async () => {
    const accessToken = Cookies.get("accessToken");
    if (!accessToken) return;

    try {
      setIsLoading(true);
      const [cats, profile, specs, eventsData] = await Promise.all([
        getCategories(accessToken),
        refreshUserProfile(accessToken),
        getSpecialists(accessToken),
        getEvents(accessToken, 1, 1000, ""),
      ]);

      if (profile?.role !== "seller" && profile?.role !== "admin") {
        router.push("/profile");
        return;
      }

      setCategories(cats || []);
      setUserRole(profile?.role || "");
      setSpecialists(specs || []);

      const loadedEvents = Array.isArray(eventsData)
        ? eventsData
        : eventsData?.events || [];
      setItems(loadedEvents);
      setTotalItems(eventsData?.total ?? loadedEvents.length);
    } catch (err) {
      console.error("Failed to fetch events dashboard data:", err);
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

  const openEdit = (item: IEvent) => {
    setEditing(item);
    setModalOpen(true);
  };

  const handleCloseWithoutSaving = () => {
    setModalOpen(false);
    setEditing(null);
  };

  const getCategoryName = useCallback(
    (categoryId?: string) => {
      if (!categoryId) return "—";
      const found = categories.find((c) => c._id === categoryId);
      return found ? resolveLocalizedText(found.title) : categoryId;
    },
    [categories, resolveLocalizedText],
  );

  const getSpecialistName = useCallback(
    (specialistId?: string) => {
      if (!specialistId) return "—";
      const found = specialists.find((s) => s._id === specialistId);
      return found ? resolveLocalizedText(found.name) : "—";
    },
    [specialists, resolveLocalizedText],
  );

  const columns: DataTableColumn<IEvent>[] = useMemo(
    () => [
      {
        key: "photo",
        header: t("photo"),
        className: "w-16",
        render: (item) => {
          const titleText = resolveLocalizedText(item.title);
          return (
            <div className="w-11 h-11 rounded-lg overflow-hidden bg-slate-200 border border-slate-200 flex items-center justify-center shrink-0">
              {item.images?.[0] ? (
                <Image
                  src={item.images[0]}
                  width={44}
                  height={44}
                  alt={titleText || "Event"}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xs font-bold text-slate-500">
                  {(titleText || "?").slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
          );
        },
      },
      {
        key: "title",
        header: t("name"),
        sortValue: (item) => resolveLocalizedText(item.title),
        searchValue: (item) =>
          typeof item.title === "string"
            ? item.title
            : Object.values(item.title || {}).join(" "),
        render: (item) => (
          <div className="font-semibold text-slate-900 line-clamp-2 max-w-sm">
            {resolveLocalizedText(item.title) || "—"}
          </div>
        ),
      },
      {
        key: "category",
        header: t("category"),
        sortValue: (item) => getCategoryName(item.category),
        searchValue: (item) => getCategoryName(item.category),
        render: (item) => (
          <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 text-xs font-semibold">
            {getCategoryName(item.category)}
          </span>
        ),
      },
      {
        key: "specialist",
        header: t("specialist"),
        sortValue: (item) => getSpecialistName(item.specialistId),
        searchValue: (item) => getSpecialistName(item.specialistId),
        render: (item) => (
          <span className="text-sm text-slate-700">
            {getSpecialistName(item.specialistId)}
          </span>
        ),
      },
      {
        key: "actions",
        header: t("actions"),
        headerClassName: "text-center w-14",
        className: "text-center align-middle w-14",
        render: (item) => (
          <div className="inline-flex flex-col items-center justify-center gap-1">
            <button
              type="button"
              onClick={() => openEdit(item)}
              disabled={isLoading}
              title={t("edit")}
              aria-label={t("edit")}
              className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white disabled:opacity-40 transition cursor-pointer"
            >
              <Pencil size={14} />
            </button>
          </div>
        ),
      },
    ],
    [t, resolveLocalizedText, getCategoryName, getSpecialistName, isLoading],
  );

  // Dropdown filters inside the collapsible DataTable filter bar
  const tableFilters: DataTableFilterConfig<IEvent>[] = useMemo(
    () => [
      {
        key: "category",
        label: t("category"),
        options: categories.map((c) => ({
          value: c._id,
          label: resolveLocalizedText(c.title),
        })),
        predicate: (row, selected) => row.category === selected,
      },
      {
        key: "specialist",
        label: t("specialist"),
        options: specialists.map((s) => ({
          value: s._id,
          label: resolveLocalizedText(s.name),
        })),
        predicate: (row, selected) => row.specialistId === selected,
      },
    ],
    [categories, specialists, resolveLocalizedText, t],
  );

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto w-full">
      <Card>
        <CardContent className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-2xl font-bold text-slate-900">
              {t("title_events")}: {totalItems}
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
                <span>{t("add_event")}</span>
              </Button>
            }
          />
        </CardContent>
      </Card>

      {/* Create / Edit Event Modal */}
      <Dialog
        open={isModalOpen}
        onOpenChange={setModalOpen}
        closeOnOverlayClick={false}
      >
        <DialogContent className="w-[95vw] sm:w-full max-w-2xl max-h-[92dvh] p-3 sm:p-6 flex flex-col">
          <DialogHeader onClose={handleCloseWithoutSaving}>
            <DialogTitle>
              {editing ? t("edit_event") : t("new_event")}
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto pr-2">
            <EventForm
              key={editing?._id || "new-event"}
              event={editing}
              token={token}
              onCancel={handleCloseWithoutSaving}
              onSaved={() => {
                setModalOpen(false);
                setEditing(null);
                fetchData();
              }}
              categories={categories}
              specialists={specialists}
              userRole={userRole}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
