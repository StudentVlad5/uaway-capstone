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
import { Plus, Pencil, Trash2, Repeat } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Lang } from "@/helper/types/common";
import {
  getActiveEvents,
  deleteActiveEvent,
} from "@/helper/api/viewActiveEventsData";
import { ActiveEventForm } from "@/components/Administration/ActiveEventForm/ActiveEventForm";
import { EventScheduleForm } from "@/components/Administration/EventScheduleForm/EventScheduleForm";
import { IActiveEvent } from "@/helper/types/activeEvent";
import { getEvents } from "@/helper/api/viewEventsData";
import { IEvent } from "@/helper/types/event";
import { refreshUserProfile } from "@/helper/api/viewProfileData";
import { useRouter } from "@/navigation";
import { formatDateDMY } from "@/lib/FormatDateDMY/formatDateDMY";
import {
  IEventSchedule,
  getEventSchedules,
  deleteEventSchedule,
} from "@/helper/api/viewEventSchedulesData";

// Extended row type to include optional fields returned for virtual schedule occurrences
type ActiveEventRow = IActiveEvent & {
  isVirtual?: boolean;
  scheduleId?: string | null;
  status?: string;
  parentEvent?: IEvent | null;
};

export default function ActiveEventsDashboard() {
  const [baseEvents, setBaseEvents] = useState<IEvent[]>([]);
  const [items, setItems] = useState<ActiveEventRow[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [schedules, setSchedules] = useState<IEventSchedule[]>([]);
  const [showSchedules, setShowSchedules] = useState(true);

  // Single event modal state
  const [isModalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ActiveEventRow | null>(null);

  // Recurring schedule modal state
  const [isScheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<IEventSchedule | null>(
    null,
  );

  const [isLoading, setIsLoading] = useState(true);

  const locale = useLocale() as Lang;
  const t = useTranslations("active_events");
  const tSchedule = useTranslations("event_schedule");
  const router = useRouter();
  const token = Cookies.get("accessToken");

  // Resolve localized event title safely for both real and virtual occurrences
  const getBaseEventTitle = useCallback(
    (eventOrItem?: string | IEvent | ActiveEventRow | null) => {
      if (!eventOrItem) return t("unknown_event");

      // Case 1: passed a whole row (real or virtual ActiveEventRow)
      const eventRef =
        typeof eventOrItem === "object" && "parentEvent" in eventOrItem
          ? eventOrItem.parentEvent || eventOrItem.eventId
          : eventOrItem;

      if (!eventRef) return t("unknown_event");

      // Case 2: populated event object
      if (typeof eventRef === "object") {
        const title = eventRef.title;
        if (typeof title === "string") return title;
        return title?.[locale] || title?.uk || title?.en || t("unknown_event");
      }

      // Case 3: string ID — look up in baseEvents
      const found = baseEvents.find(
        (ev) => String(ev._id) === String(eventRef),
      );
      if (!found) return t("unknown_event");
      if (typeof found.title === "string") return found.title;
      return (
        found.title?.[locale] ||
        found.title?.uk ||
        found.title?.en ||
        t("unknown_event")
      );
    },
    [baseEvents, locale, t],
  );
  // Load user role, base events, active events, and all event schedules
  const fetchData = useCallback(async () => {
    const accessToken = Cookies.get("accessToken");
    if (!accessToken) return;

    try {
      setIsLoading(true);
      const [profile, eventsRes, activeRes, schedulesRes] = await Promise.all([
        refreshUserProfile<{ role?: string }>(accessToken),
        getEvents<IEvent[] | { events?: IEvent[] }>(accessToken, 1, 1000, ""),
        getActiveEvents<
          ActiveEventRow[] | { data?: ActiveEventRow[]; total?: number }
        >(accessToken, {
          page: 1,
          limit: 1000,
          search: "",
          filter: "all",
        }),
        getEventSchedules(accessToken),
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
      setTotalItems(
        Array.isArray(activeRes)
          ? loadedItems.length
          : (activeRes?.total ?? loadedItems.length),
      );

      const loadedSchedules = Array.isArray(schedulesRes)
        ? schedulesRes
        : schedulesRes?.data || [];
      setSchedules(loadedSchedules);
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

  const openEdit = useCallback(
    (item: ActiveEventRow) => {
      if (item.isVirtual && item.scheduleId) {
        const foundSchedule = schedules.find(
          (s) => String(s._id) === String(item.scheduleId),
        );
        if (foundSchedule) {
          setEditingSchedule(foundSchedule);
          setScheduleModalOpen(true);
          return;
        }
      }
      setEditing(item);
      setModalOpen(true);
    },
    [schedules],
  );

  const handleCloseWithoutSaving = () => {
    setModalOpen(false);
    setEditing(null);
  };

  const openCreateSchedule = () => {
    setEditingSchedule(null);
    setScheduleModalOpen(true);
  };

  const handleCloseScheduleModal = () => {
    setScheduleModalOpen(false);
    setEditingSchedule(null);
  };

  const handleEditSchedule = useCallback((schedule: IEventSchedule) => {
    setEditingSchedule(schedule);
    setScheduleModalOpen(true);
  }, []);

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

  const handleDeleteSchedule = useCallback(
    async (scheduleId?: string) => {
      if (!scheduleId) return;
      if (!window.confirm(tSchedule("delete_confirm"))) return;

      const accessToken = Cookies.get("accessToken");
      if (!accessToken) return;

      try {
        await deleteEventSchedule(accessToken, scheduleId);
        setSchedules((prev) => prev.filter((s) => s._id !== scheduleId));
        await fetchData();
      } catch (err) {
        console.error("Delete schedule error:", err);
      }
    },
    [tSchedule, fetchData],
  );

  const columns: DataTableColumn<ActiveEventRow>[] = useMemo(
    () => [
      {
        key: "date_time",
        header: t("date_time"),
        sortValue: (item) =>
          `${new Date(item.date).toISOString().slice(0, 10)} ${item.time || ""}`,
        searchValue: (item) => `${formatDateDMY(item.date)} ${item.time || ""}`,
        render: (item) => (
          <div className="space-y-1">
            <div className="font-semibold text-slate-900 whitespace-nowrap">
              {formatDateDMY(item.date)} - {item.time}
            </div>
            {(item.isVirtual || item.scheduleId) && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-600 text-[10px] font-bold">
                <Repeat size={11} />
                {tSchedule("recurring_badge")}
              </span>
            )}
          </div>
        ),
      },
      {
        key: "event",
        header: t("event"),
        sortValue: (item) => getBaseEventTitle(item),
        searchValue: (item) => {
          const eventRef = item.parentEvent || item.eventId;
          if (!eventRef) return "";
          if (typeof eventRef === "object") {
            return typeof eventRef.title === "string"
              ? eventRef.title
              : Object.values(eventRef.title || {}).join(" ");
          }
          const found = baseEvents.find(
            (ev) => String(ev._id) === String(eventRef),
          );
          if (!found) return "";
          return typeof found.title === "string"
            ? found.title
            : Object.values(found.title || {}).join(" ");
        },
        render: (item) => (
          <div className="font-semibold text-slate-900 line-clamp-2 max-w-xs">
            {getBaseEventTitle(item)}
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
              .join(", ") || "-"}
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
              title={item.isVirtual ? tSchedule("edit_title") : t("edit")}
              aria-label={item.isVirtual ? tSchedule("edit_title") : t("edit")}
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
    [
      t,
      tSchedule,
      getBaseEventTitle,
      baseEvents,
      isLoading,
      openEdit,
      handleDelete,
    ],
  );

  // Dropdown filters inside the collapsible DataTable filter bar
  const tableFilters: DataTableFilterConfig<ActiveEventRow>[] = useMemo(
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
          const rowEventId =
            typeof row.eventId === "object" && row.eventId !== null
              ? (row.eventId as IEvent)._id
              : row.parentEvent?._id || row.eventId;
          return String(rowEventId) === String(selected);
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

          {/* Collapsible Recurring Event Schedules Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowSchedules((prev) => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between bg-slate-50 hover:bg-slate-100 transition cursor-pointer"
            >
              <span className="font-semibold text-sm text-slate-800 inline-flex items-center gap-2">
                <Repeat size={15} className="text-blue-600" />
                {tSchedule("schedules_list_title")} ({schedules.length})
              </span>
              <span className="text-xs text-slate-500">
                {showSchedules ? tSchedule("collapse") : tSchedule("expand")}
              </span>
            </button>

            {showSchedules && (
              <div className="overflow-x-auto">
                {schedules.length === 0 ? (
                  <p className="p-4 text-sm text-slate-500">
                    {tSchedule("no_schedules")}
                  </p>
                ) : (
                  <table className="w-full text-sm text-left border-collapse">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2 font-medium">{t("event")}</th>
                        <th className="px-3 py-2 font-medium">
                          {tSchedule("period")}
                        </th>
                        <th className="px-3 py-2 font-medium">
                          {tSchedule("time")}
                        </th>
                        <th className="px-3 py-2 font-medium">
                          {t("price")} / {t("seats")}
                        </th>
                        <th className="px-3 py-2 font-medium">{t("status")}</th>
                        <th className="px-3 py-2 font-medium text-right">
                          {t("actions")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {schedules.map((s, idx) => {
                        const eventTitle =
                          typeof s.eventId === "object" && s.eventId !== null
                            ? (s.eventId as IEvent).title?.[locale] ||
                              (s.eventId as IEvent).title?.uk ||
                              t("unknown_event")
                            : getBaseEventTitle(s.eventId);

                        return (
                          <tr
                            key={s._id}
                            className={
                              idx % 2 === 0 ? "bg-white" : "bg-slate-50/70"
                            }
                          >
                            <td className="px-3 py-2 font-medium text-slate-900">
                              {eventTitle}
                            </td>
                            <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                              {s.startDate ? formatDateDMY(s.startDate) : "-"} -{" "}
                              {s.endDate
                                ? formatDateDMY(s.endDate)
                                : tSchedule("no_end_date")}
                            </td>
                            <td className="px-3 py-2 text-slate-600">
                              {s.time || "-"}
                            </td>
                            <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                              {s.price} € / {s.seats}
                            </td>
                            <td className="px-3 py-2">
                              <span
                                className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                  s.isActive
                                    ? "bg-emerald-100 text-emerald-700"
                                    : "bg-slate-200 text-slate-600"
                                }`}
                              >
                                {s.isActive
                                  ? t("status_active")
                                  : tSchedule("status_inactive")}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-right whitespace-nowrap space-x-1.5">
                              <button
                                type="button"
                                onClick={() => handleEditSchedule(s)}
                                title={tSchedule("edit_title")}
                                aria-label={tSchedule("edit_title")}
                                className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white transition cursor-pointer"
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSchedule(s._id)}
                                title={t("delete")}
                                aria-label={t("delete")}
                                className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-red-50 text-red-600 hover:bg-red-600 hover:text-white transition cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            )}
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
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={openCreateSchedule}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 text-sm font-semibold transition cursor-pointer"
                >
                  <Repeat size={15} />
                  <span>{tSchedule("add_schedule")}</span>
                </button>
                <Button
                  onClick={openCreate}
                  className="inline-flex items-center gap-1.5"
                >
                  <Plus size={16} />
                  <span>{t("add")}</span>
                </Button>
              </div>
            }
          />
        </CardContent>
      </Card>

      {/* Create / Edit Single Active Event Modal */}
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

      {/* Create / Edit Recurring Event Schedule Modal */}
      <Dialog
        open={isScheduleModalOpen}
        onOpenChange={setScheduleModalOpen}
        closeOnOverlayClick={false}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader
            className="shrink-0"
            onClose={handleCloseScheduleModal}
            closeTitle={tSchedule("close_without_saving")}
          >
            <DialogTitle>
              {editingSchedule
                ? tSchedule("edit_title")
                : tSchedule("create_title")}
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto pr-2">
            <EventScheduleForm
              key={editingSchedule?._id || "new-event-schedule"}
              baseEvents={baseEvents}
              schedule={editingSchedule}
              token={token}
              onCancel={handleCloseScheduleModal}
              onSaved={() => {
                setScheduleModalOpen(false);
                setEditingSchedule(null);
                fetchData();
              }}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
