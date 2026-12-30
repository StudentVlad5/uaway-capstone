"use client";

import { useEffect, useState, useCallback } from "react";
import axios from "axios";
import { useLocale, useTranslations } from "next-intl";
import {
  Loader2,
  Search,
  RefreshCw,
  Copy,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Eye,
  Pencil,
  ChevronLeft,
  ChevronRight,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/UI/Button/Button";
import { Input } from "@/components/UI/Input/Input";
import StatusBadge from "@/components/UI/StatusBadge/StatusBadge";
import {
  getIncomingServiceRequests,
  getAllServiceRequestsAdmin,
  updateServiceRequestStatus,
} from "@/helper/api/cabinetOrdersApi";
import {
  KNOWN_STATUSES,
  type ServiceRequestItem,
} from "@/helper/types/ordersTable";
import { OrderDetailsDialog } from "./OrderDetailsDialog";
import { CloneOrderModal } from "./CloneOrderModal";

export function IncomingOrdersTable({ mode }: { mode: "seller" | "admin" }) {
  const t = useTranslations("incomingOrders");
  const locale = useLocale();

  const [items, setItems] = useState<ServiceRequestItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [cloneTarget, setCloneTarget] = useState<ServiceRequestItem | null>(
    null,
  );
  const [selectedOrder, setSelectedOrder] = useState<ServiceRequestItem | null>(
    null,
  );
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [openInEditMode, setOpenInEditMode] = useState(false);

  const limit = 10;

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const getStatusLabel = (status: string) =>
    KNOWN_STATUSES.includes(status as (typeof KNOWN_STATUSES)[number])
      ? t(`status_${status}`)
      : status;

  const loadOrders = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const fetcher =
        mode === "admin"
          ? getAllServiceRequestsAdmin
          : getIncomingServiceRequests;
      const data = await fetcher({
        status: statusFilter,
        search: debouncedSearch || undefined,
        page,
        limit,
      });
      setItems(data.items || []);
      setTotal(data.total || 0);
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || t("loadError"));
      } else {
        setError(t("loadError"));
      }
    } finally {
      setIsLoading(false);
    }
  }, [mode, statusFilter, debouncedSearch, page, t]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleStatusChange = async (id: string, status: string) => {
    setUpdatingId(id);
    try {
      await updateServiceRequestStatus(id, { status });
      setItems((prev) =>
        prev.map((item) => (item._id === id ? { ...item, status } : item)),
      );
      if (selectedOrder?._id === id) {
        setSelectedOrder((prev) => (prev ? { ...prev, status } : prev));
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        alert(err.response?.data?.message || t("statusUpdateError"));
      } else {
        alert(t("statusUpdateError"));
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const openModal = (order: ServiceRequestItem, edit: boolean) => {
    setSelectedOrder(order);
    setOpenInEditMode(edit);
    setIsDetailsOpen(true);
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const fromItem = total === 0 ? 0 : (page - 1) * limit + 1;
  const toItem = Math.min(page * limit, total);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm p-5 sm:p-6 space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Wrench size={22} />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {t("title")}
              </h1>
              <p className="text-xs font-semibold text-slate-500 tabular-nums">
                {total > 0 ? `${fromItem}–${toItem} / ${total}` : "0 / 0"}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadOrders}
            disabled={isLoading}
          >
            <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
            <span>{t("refresh")}</span>
          </Button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search
              size={15}
              className="absolute left-3.5 top-2.5 z-10 text-slate-400 pointer-events-none"
            />
            <Input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="pl-9 bg-slate-50 border-slate-200 focus:bg-white shadow-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="px-3.5 py-2 text-sm font-semibold text-slate-700 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600 transition cursor-pointer"
          >
            <option value="all">{t("allStatuses")}</option>
            <option value="searching">{t("status_searching")}</option>
            <option value="accepted">{t("status_accepted")}</option>
            <option value="in_progress">{t("status_in_progress")}</option>
            <option value="completed">{t("status_completed")}</option>
            <option value="cancelled">{t("status_cancelled")}</option>
          </select>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-700">
            <AlertCircle size={17} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Table */}
        {isLoading && items.length === 0 ? (
          <div className="flex items-center justify-center py-16 text-slate-500 text-sm font-semibold">
            <Loader2 size={20} className="animate-spin mr-2 text-blue-600" />
            {t("loading")}
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 px-4 text-center rounded-2xl bg-slate-50 border border-slate-200/80 text-sm font-medium text-slate-500">
            {t("empty")}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-black uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">{t("colCodeDate")}</th>
                  <th className="px-4 py-3">{t("colTaskCity")}</th>
                  <th className="px-4 py-3">{t("colClient")}</th>
                  {mode === "admin" && (
                    <th className="px-4 py-3">{t("colSpecialist")}</th>
                  )}
                  <th className="px-4 py-3">{t("colStatus")}</th>
                  <th className="px-4 py-3 text-right">{t("colActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item, idx) => {
                  const spec =
                    item.assignedSpecialist || item.currentOfferSpecialist;
                  const isRowUpdating = updatingId === item._id;

                  return (
                    <tr
                      key={item._id}
                      className={`transition-colors hover:bg-blue-50/40 ${
                        idx % 2 === 1 ? "bg-slate-50/40" : "bg-white"
                      }`}
                    >
                      <td className="px-4 py-3.5 align-middle">
                        <div className="font-mono text-xs font-bold text-slate-900">
                          {item.requestCode}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                          {new Date(item.createdAt).toLocaleDateString(locale)}
                        </div>
                        {item.notificationStatus === "failed" && (
                          <span className="inline-block mt-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-red-100 text-red-700">
                            {t("emailFailed")}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        <div className="font-bold text-slate-900 line-clamp-2">
                          {item.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {item.location?.city ?? item.city ?? "-"}
                          {item.estimatedBudget
                            ? ` · €${item.estimatedBudget}`
                            : ""}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-middle text-xs">
                        <div className="font-semibold text-slate-800">
                          {item.clientContact?.name || "-"}
                        </div>
                        <div className="text-slate-500 tabular-nums">
                          {item.clientContact?.phone || "-"}
                        </div>
                      </td>

                      {mode === "admin" && (
                        <td className="px-4 py-3.5 align-middle text-xs">
                          <div className="font-semibold text-slate-800">
                            {spec?.name?.[locale] ||
                              spec?.name?.uk ||
                              spec?.name?.en ||
                              "-"}
                          </div>
                          <div className="font-mono text-[11px] text-slate-400">
                            {spec?.specialistCode || ""}
                          </div>
                        </td>
                      )}

                      <td className="px-4 py-3.5 align-middle">
                        <StatusBadge
                          status={item.status}
                          label={getStatusLabel(item.status)}
                          className="uppercase tracking-wide text-[11px] font-bold"
                        />
                      </td>

                      <td className="px-4 py-3.5 align-middle text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => openModal(item, false)}
                            title={t("actionDetails")}
                          >
                            <Eye size={14} />
                          </Button>

                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => openModal(item, true)}
                            title={t("actionEdit")}
                          >
                            <Pencil size={14} />
                          </Button>

                          {item.status === "searching" && (
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              isLoading={isRowUpdating}
                              onClick={() =>
                                handleStatusChange(item._id, "accepted")
                              }
                              title={t("actionAccept")}
                              className="bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500 px-2.5"
                            >
                              {!isRowUpdating && <CheckCircle2 size={14} />}
                              <span className="hidden xl:inline">
                                {t("actionAccept")}
                              </span>
                            </Button>
                          )}

                          {item.status === "accepted" && (
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              isLoading={isRowUpdating}
                              onClick={() =>
                                handleStatusChange(item._id, "in_progress")
                              }
                              title={t("actionStartWork")}
                              className="bg-blue-600 hover:bg-blue-700 focus:ring-blue-500 px-2.5"
                            >
                              <span className="hidden xl:inline">
                                {t("actionStartWork")}
                              </span>
                            </Button>
                          )}

                          {item.status === "in_progress" && (
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              isLoading={isRowUpdating}
                              onClick={() =>
                                handleStatusChange(item._id, "completed")
                              }
                              title={t("actionComplete")}
                              className="bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500 px-2.5"
                            >
                              <span>{t("actionComplete")}</span>
                            </Button>
                          )}

                          {item.status !== "cancelled" &&
                            item.status !== "completed" && (
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                isLoading={isRowUpdating}
                                onClick={() =>
                                  handleStatusChange(item._id, "cancelled")
                                }
                                title={t("actionCancel")}
                                className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 focus:ring-red-400"
                              >
                                {!isRowUpdating && <XCircle size={15} />}
                              </Button>
                            )}

                          {mode === "admin" && (
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              onClick={() => setCloneTarget(item)}
                              title={t("actionCloneTitle")}
                              className="border-slate-300 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Copy size={13} />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              {t("page")} {page} / {totalPages} ({fromItem}–{toItem} / {total})
            </span>

            <div className="inline-flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page === 1 || isLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={15} />
                {t("prev")}
              </Button>

              <span className="px-3 py-1.5 text-xs font-black rounded-xl bg-blue-600 text-white tabular-nums min-w-[36px] text-center shadow-sm shadow-blue-600/20">
                {page}
              </span>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages || isLoading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                {t("next")}
                <ChevronRight size={15} />
              </Button>
            </div>
          </div>
        )}
      </div>

      <OrderDetailsDialog
        order={selectedOrder}
        open={isDetailsOpen}
        initialEditMode={openInEditMode}
        onOpenChange={setIsDetailsOpen}
        onUpdated={(updated) => {
          setSelectedOrder(updated);
          setItems((prev) =>
            prev.map((item) => (item._id === updated._id ? updated : item)),
          );
        }}
      />

      <CloneOrderModal
        target={cloneTarget}
        onClose={() => setCloneTarget(null)}
        onCloned={loadOrders}
      />
    </div>
  );
}
