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
import { Lang } from "@/helper/types/common";
import {
  getActiveEvents,
  deleteActiveEvent,
} from "@/helper/api/viewActiveEventsData";
import { ActiveEventForm } from "@/components/Administration/ActiveEventForm/ActiveEventForm";
import { IActiveEvent } from "@/helper/types/activeEvent";
import { getEvents } from "@/helper/api/viewEventsData";
import { IEvent } from "@/helper/types/event";
import { refreshUserProfile } from "@/helper/api/viewProfileData";
import { useRouter } from "@/navigation";
import { formatDateDMY } from "@/lib/FormatDateDMY/formatDateDMY";

export default function ActiveEventsDashboard() {
  const [baseEvents, setBaseEvents] = useState<IEvent[]>([]);
  const [items, setItems] = useState<IActiveEvent[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [isModalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<IActiveEvent | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const locale = useLocale() as Lang;
  const t = useTranslations("active_events");
  const router = useRouter();
  const token = Cookies.get("accessToken");

  // Resolve localized event title safely
  const getBaseEventTitle = useCallback(
    (eventId?: string) => {
      if (!eventId) return t("unknown_event");
      const found = baseEvents.find((ev) => ev._id === eventId);
      if (!found) return t("unknown_event");
      if (typeof found.title === "string") return found.title;
      return found.title?.[locale] || found.title?.uk || t("unknown_event");
    },
    [baseEvents, locale, t],
  );

  // Load user role, base events, and all active/archived event schedules
  const fetchData = useCallback(async () => {
    const accessToken = Cookies.get("accessToken");
    if (!accessToken) return;

    try {
      setIsLoading(true);
      const [profile, eventsRes, activeRes] = await Promise.all([
        refreshUserProfile(accessToken),
        getEvents(accessToken, 1, 1000, ""),
        getActiveEvents(accessToken, {
          page: 1,
          limit: 1000,
          search: "",
          filter: "all",
        }),
      ]);

      if (profile?.role !== "seller" && profile?.role !== "admin") {
        router.push("/profile");
        return;
      }

      const loadedBaseEvents = Array.isArray(eventsRes)
        ? eventsRes
        : eventsRes?.events || [];
      setBaseEvents(loadedBaseEvents);

      const loadedItems = Array.isArray(activeRes)
        ? activeRes
        : activeRes?.data || [];
      setItems(loadedItems);
      setTotalItems(activeRes?.total ?? loadedItems.length);
    } catch (err) {
      console.error("Failed to fetch active events data:", err);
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

  const openEdit = (item: IActiveEvent) => {
    setEditing(item);
    setModalOpen(true);
  };

  const handleCloseWithoutSaving = () => {
    setModalOpen(false);
    setEditing(null);
  };

  const handleDelete = useCallback(
    async (id?: string) => {
      if (!id) return;
      if (!confirm(t("delete_confirm"))) return;

      const accessToken = Cookies.get("accessToken");
      if (!accessToken) return;

      try {
        await deleteActiveEvent(accessToken, id, t("deleted_success"));
        fetchData();
      } catch (err) {
        console.error("Failed to delete active event:", err);
      }
    },
    [t, fetchData],
  );

  const columns: DataTableColumn<IActiveEvent>[] = useMemo(
    () => [
      {
        key: "date_time",
        header: t("date_time"),
        sortValue: (item) =>
          `${new Date(item.date).toISOString().slice(0, 10)} ${item.time || ""}`,
        searchValue: (item) => `${formatDateDMY(item.date)} ${item.time || ""}`,
        render: (item) => (
          <div className="font-semibold text-slate-900 whitespace-nowrap">
            {formatDateDMY(item.date)} - {item.time}
          </div>
        ),
      },
      {
        key: "event",
        header: t("event"),
        sortValue: (item) => getBaseEventTitle(item.eventId),
        searchValue: (item) => {
          const found = baseEvents.find((ev) => ev._id === item.eventId);
          if (!found) return "";
          return typeof found.title === "string"
            ? found.title
            : Object.values(found.title || {}).join(" ");
        },
        render: (item) => (
          <div className="font-semibold text-slate-900 line-clamp-2 max-w-xs">
            {getBaseEventTitle(item.eventId)}
          </div>
        ),
      },
      {
        key: "location",
        header: t("location"),
        sortValue: (item) =>
          `${item?.location?.city || ""} ${item?.location?.address || ""}`,
        searchValue: (item) =>
          `${item?.location?.city || ""} ${item?.location?.address || ""}`,
        render: (item) => (
          <span className="text-xs text-slate-600 line-clamp-2 max-w-xs">
            {[item?.location?.city, item?.location?.address]
              .filter(Boolean)
              .join(", ") || "—"}
          </span>
        ),
      },
      {
        key: "seats",
        header: t("seats"),
        headerClassName: "text-center",
        className: "text-center whitespace-nowrap",
        sortValue: (item) => Number(item.booking ?? 0),
        render: (item) => (
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-50 text-xs font-semibold text-slate-700">
            <span className="font-bold text-blue-700">{item.booking ?? 0}</span>
            <span className="mx-1 text-slate-400">/</span>
            <span>{item.seats}</span>
          </span>
        ),
      },
      {
        key: "price",
        header: t("price"),
        sortValue: (item) => Number(item.price ?? 0),
        render: (item) => (
          <span className="font-bold text-emerald-700 whitespace-nowrap">
            {item.price} €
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
            <button
              type="button"
              onClick={() => handleDelete(item._id)}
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
    [t, getBaseEventTitle, baseEvents, isLoading, handleDelete],
  );

  // Dropdown filters inside the collapsible DataTable filter bar
  const tableFilters: DataTableFilterConfig<IActiveEvent>[] = useMemo(
    () => [
      {
        key: "status",
        label: t("status"),
        defaultValue: "active",
        options: [
          { value: "active", label: t("status_active") },
          { value: "archived", label: t("status_archived") },
        ],
        predicate: (row, selected) => {
          const isPast = new Date(row.date) < new Date();
          const rowStatus =
            (row as IActiveEvent & { status?: string }).status ||
            (isPast ? "archived" : "active");
          return rowStatus === selected;
        },
      },
      {
        key: "eventId",
        label: t("event"),
        options: baseEvents
          .filter((ev): ev is IEvent & { _id: string } => Boolean(ev._id))
          .map((ev) => ({
            value: ev._id,
            label:
              (typeof ev.title === "string"
                ? ev.title
                : ev.title?.[locale] || ev.title?.uk) || t("unknown_event"),
          })),
        predicate: (row, selected) => row.eventId === selected,
      },
    ],
    [baseEvents, locale, t],
  );

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto w-full">
      <Card>
        <CardContent className="p-6 space-y-5">
          <div className="flex flex-wrap justify-between items-center gap-4">
            <h1 className="text-2xl font-bold text-slate-900">
              {t("title")}: {totalItems}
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
                <span>{t("add")}</span>
              </Button>
            }
          />
        </CardContent>
      </Card>

      {/* Create / Edit Active Event Modal */}
      <Dialog
        open={isModalOpen}
        onOpenChange={setModalOpen}
        closeOnOverlayClick={false}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader
            className="shrink-0"
            onClose={handleCloseWithoutSaving}
            closeTitle={t("close_without_saving")}
          >
            <DialogTitle>{editing ? t("edit") : t("create")}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto pr-2">
            <ActiveEventForm
              key={editing?._id || "new-active-event"}
              baseEvents={baseEvents}
              activeEvent={editing}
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
