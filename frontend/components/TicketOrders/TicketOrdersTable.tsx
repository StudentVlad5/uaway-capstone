"use client";

import { useEffect, useState, useCallback } from "react";
import Cookies from "js-cookie";
import axios from "axios";
import {
  Loader2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Eye,
  Pencil,
  AlertCircle,
  Ticket,
} from "lucide-react";
import { useRouter } from "@/navigation";
import { useTranslations, useLocale } from "next-intl";

import { refreshUserProfile } from "@/helper/api/viewProfileData";
import {
  getOrganizerTicketOrders,
  getAllTicketOrdersAdmin,
  updateTicketOrderStatus,
} from "@/helper/api/cabinetOrdersApi";
import type { Lang } from "@/helper/types/common";
import {
  STATUS_BADGE,
  type TicketOrderItem,
} from "@/helper/types/ticketOrders";
import { TicketOrdersFilters } from "./TicketOrdersFilters";
import { TicketOrderDetailsDialog } from "./TicketOrderDetailsDialog";

export default function TicketOrdersTable() {
  const [role, setRole] = useState<"seller" | "admin" | null>(null);
  const [items, setItems] = useState<TicketOrderItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [isModalOpen, setModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<TicketOrderItem | null>(
    null,
  );
  const [openInEditMode, setOpenInEditMode] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const router = useRouter();
  const token = Cookies.get("accessToken");
  const t = useTranslations("ticketOrders");
  const locale = useLocale() as Lang;

  const limit = 10;

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const fetchProfile = async () => {
      if (!token) {
        router.push("/login");
        return;
      }
      try {
        const data = await refreshUserProfile(token);
        if (data.role !== "seller" && data.role !== "admin") {
          router.push("/profile");
          return;
        }
        setRole(data.role);
      } catch (err: unknown) {
        if (err instanceof Error) setError(err.message);
      }
    };

    fetchProfile();
  }, [router, token]);

  const fetchData = useCallback(async () => {
    if (!role) return;

    setIsLoading(true);
    setError("");
    try {
      const fetcher =
        role === "admin" ? getAllTicketOrdersAdmin : getOrganizerTicketOrders;

      const response = await fetcher({
        status: statusFilter,
        search: debouncedSearch || undefined,
        page,
        limit,
      });

      setItems(response.items || []);
      setTotal(response.total || 0);
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || t("Failed to fetch orders"));
      } else {
        setError(t("Failed to fetch orders"));
      }
    } finally {
      setIsLoading(false);
    }
  }, [role, page, statusFilter, debouncedSearch, t]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleStatusChange = async (
    orderId: string,
    newStatus: "new" | "accept" | "reject",
  ) => {
    setUpdatingId(orderId);
    try {
      await updateTicketOrderStatus(orderId, newStatus);

      setItems((prev) =>
        prev.map((order) =>
          order._id === orderId ? { ...order, status: newStatus } : order,
        ),
      );

      if (selectedOrder && selectedOrder._id === orderId) {
        setSelectedOrder((prev) =>
          prev ? { ...prev, status: newStatus } : prev,
        );
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        alert(err.response?.data?.message || t("Failed to update status"));
      } else {
        alert(t("Failed to update status"));
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const openModal = (item: TicketOrderItem, edit: boolean) => {
    setSelectedOrder(item);
    setOpenInEditMode(edit);
    setModalOpen(true);
  };

  const handleOrderUpdated = (
    orderId: string,
    fields: Partial<TicketOrderItem>,
  ) => {
    setSelectedOrder((prev) =>
      prev && prev._id === orderId ? { ...prev, ...fields } : prev,
    );
    setItems((prev) =>
      prev.map((order) =>
        order._id === orderId ? { ...order, ...fields } : order,
      ),
    );
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const fromItem = total === 0 ? 0 : (page - 1) * limit + 1;
  const toItem = Math.min(page * limit, total);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Ticket size={22} />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {t("Orders Management")}
              </h1>
              <p className="text-xs font-semibold text-slate-500 tabular-nums">
                {total > 0 ? `${fromItem}–${toItem} / ${total}` : "0 / 0"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchData}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
            <span>{t("Refresh")}</span>
          </button>
        </div>

        <TicketOrdersFilters
          search={search}
          statusFilter={statusFilter}
          onSearchChange={setSearch}
          onStatusFilterChange={(value) => {
            setPage(1);
            setStatusFilter(value);
          }}
        />

        {error && (
          <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-700">
            <AlertCircle size={17} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isLoading && items.length === 0 ? (
          <div className="flex items-center justify-center py-16 text-slate-500 text-sm font-semibold">
            <Loader2 size={20} className="animate-spin mr-2 text-blue-600" />
            {t("Loading")}
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 px-4 text-center rounded-2xl bg-slate-50 border border-slate-200/80 text-sm font-medium text-slate-500">
            {t("No orders found")}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-black uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">ID / {t("Date")}</th>
                  <th className="px-4 py-3">{t("Event")}</th>
                  <th className="px-4 py-3">{t("Customer")}</th>
                  <th className="px-4 py-3 text-right">{t("Seats")}</th>
                  <th className="px-4 py-3 text-right">{t("Amount")}</th>
                  <th className="px-4 py-3">{t("Status")}</th>
                  <th className="px-4 py-3 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((order, idx) => {
                  const isRowUpdating = updatingId === order._id;

                  return (
                    <tr
                      key={order._id}
                      className={`transition-colors hover:bg-blue-50/40 ${
                        idx % 2 === 1 ? "bg-slate-50/40" : "bg-white"
                      }`}
                    >
                      <td className="px-4 py-3.5 align-middle">
                        <div className="font-mono text-xs font-bold text-slate-900">
                          #{order._id.slice(-6).toUpperCase()}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                          {new Date(order.createdAt).toLocaleDateString(locale)}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        <div className="font-bold text-slate-900 line-clamp-2">
                          {order.eventId?.title?.[locale] ||
                            order.eventId?.title?.uk ||
                            order.eventId?.title?.en ||
                            t("N/A")}
                        </div>
                        {order.activeEventID?.date && (
                          <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                            {new Date(
                              order.activeEventID.date,
                            ).toLocaleDateString(locale)}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        <div className="font-semibold text-slate-800">
                          {order.userName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {order.userEmail}
                        </div>
                        {order.userPhone && (
                          <div className="text-xs text-slate-400 tabular-nums">
                            {order.userPhone}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-middle text-right font-bold text-slate-700 tabular-nums">
                        {order.bookingSeats}
                      </td>

                      <td className="px-4 py-3.5 align-middle text-right font-black text-slate-900 tabular-nums">
                        €{order.priceTotal}
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide border ${
                            STATUS_BADGE[order.status]
                          }`}
                        >
                          {t(order.status)}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 align-middle text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {order.status === "new" && (
                            <>
                              <button
                                type="button"
                                disabled={isRowUpdating}
                                onClick={() =>
                                  handleStatusChange(order._id, "accept")
                                }
                                title={t("accept")}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer"
                              >
                                {isRowUpdating ? (
                                  <Loader2 size={14} className="animate-spin" />
                                ) : (
                                  <CheckCircle2 size={14} />
                                )}
                                <span className="hidden xl:inline">
                                  {t("accept")}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={isRowUpdating}
                                onClick={() =>
                                  handleStatusChange(order._id, "reject")
                                }
                                title={t("reject")}
                                className="inline-flex items-center justify-center p-1.5 text-xs font-bold rounded-xl border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-60 transition cursor-pointer"
                              >
                                {isRowUpdating ? (
                                  <Loader2 size={14} className="animate-spin" />
                                ) : (
                                  <XCircle size={15} />
                                )}
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => openModal(order, false)}
                            title={t("View Details")}
                            className="inline-flex items-center justify-center p-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition cursor-pointer"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openModal(order, true)}
                            title={t("Edit")}
                            className="inline-flex items-center justify-center p-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition cursor-pointer"
                          >
                            <Pencil size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              {t("Page")} {page} / {totalPages} ({fromItem}–{toItem} / {total})
            </span>

            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                disabled={page === 1 || isLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <ChevronLeft size={15} />
                {t("Prev")}
              </button>

              <span className="px-3 py-2 text-xs font-black rounded-xl bg-blue-600 text-white tabular-nums min-w-[36px] text-center shadow-sm shadow-blue-600/20">
                {page}
              </span>

              <button
                type="button"
                disabled={page >= totalPages || isLoading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                {t("Next")}
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

      <TicketOrderDetailsDialog
        order={selectedOrder}
        open={isModalOpen}
        initialEditMode={openInEditMode}
        token={token}
        updatingId={updatingId}
        onOpenChange={setModalOpen}
        onStatusChange={handleStatusChange}
        onUpdated={handleOrderUpdated}
      />
    </div>
  );
}
