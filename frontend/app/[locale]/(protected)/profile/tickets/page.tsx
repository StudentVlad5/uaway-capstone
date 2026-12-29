"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/UI/Dialog/dialog";
import Cookies from "js-cookie";
import axios from "axios";
import {
  Loader2,
  RefreshCw,
  Search,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Eye,
  Pencil,
  Save,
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
  updateTicketOrderDetails,
} from "@/helper/api/cabinetOrdersApi";
import type { Lang } from "@/helper/types/common";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3030/api";

interface TicketOrderItem {
  _id: string;
  eventId?: {
    _id: string;
    title?: Partial<Record<Lang, string>>;
    category?: string;
  };
  activeEventID?: {
    _id: string;
    date?: string;
    price?: number;
  };
  userName: string;
  userEmail: string;
  userPhone?: string;
  bookingSeats: number;
  priceTotal: number;
  status: "new" | "accept" | "reject";
  createdAt: string;
}

interface EventSlotOption {
  _id: string;
  date?: string;
  time?: string;
  price?: number;
  vacancies?: number;
  seats?: number;
  status?: string;
}

interface EditTicketForm {
  userName: string;
  userEmail: string;
  userPhone: string;
  bookingSeats: string;
  activeEventID: string;
}

const STATUS_BADGE: Record<TicketOrderItem["status"], string> = {
  new: "bg-amber-100 text-amber-800 border-amber-200",
  accept: "bg-emerald-100 text-emerald-800 border-emerald-200",
  reject: "bg-red-100 text-red-700 border-red-200",
};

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
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [eventSlots, setEventSlots] = useState<EventSlotOption[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [editForm, setEditForm] = useState<EditTicketForm>({
    userName: "",
    userEmail: "",
    userPhone: "",
    bookingSeats: "1",
    activeEventID: "",
  });

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const router = useRouter();
  const token = Cookies.get("accessToken");
  const t = useTranslations("ticketOrders");
  const locale = useLocale() as Lang;

  const limit = 10;

  // Debounce пошуку
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  // Перевірка прав доступу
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

  // Завантаження замовлень квитків відповідно до ролі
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

  // Підвантаження доступних дат (слотів) події для dropdown у модалці редагування
  useEffect(() => {
    const eventId = selectedOrder?.eventId?._id;
    if (!isModalOpen || !isEditing || !eventId) return;

    let cancelled = false;
    const loadSlots = async () => {
      setSlotsLoading(true);
      try {
        const res = await axios.get(`${API_URL}/active-events`, {
          params: { eventId, limit: 100 },
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });

        const raw =
          res.data?.data ||
          res.data?.items ||
          (Array.isArray(res.data) ? res.data : []);

        if (!cancelled) {
          setEventSlots(Array.isArray(raw) ? raw : []);
        }
      } catch (err) {
        console.error("Failed to load event slots:", err);
        if (!cancelled) setEventSlots([]);
      } finally {
        if (!cancelled) setSlotsLoading(false);
      }
    };

    loadSlots();
    return () => {
      cancelled = true;
    };
  }, [isModalOpen, isEditing, selectedOrder?.eventId?._id, token]);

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

  const openDetails = (item: TicketOrderItem) => {
    setSelectedOrder(item);
    setIsEditing(false);
    setEventSlots([]);
    setEditForm({
      userName: item.userName || "",
      userEmail: item.userEmail || "",
      userPhone: item.userPhone || "",
      bookingSeats: String(item.bookingSeats ?? 1),
      activeEventID:
        typeof item.activeEventID === "string"
          ? item.activeEventID
          : item.activeEventID?._id || "",
    });
    setModalOpen(true);
  };

  const openEdit = (item: TicketOrderItem) => {
    openDetails(item);
    setIsEditing(true);
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;

    const isRejected = selectedOrder.status === "reject";

    setIsSaving(true);
    try {
      const payload: {
        userName: string;
        userEmail: string;
        userPhone: string;
        bookingSeats?: number;
        activeEventID?: string;
      } = {
        userName: editForm.userName.trim(),
        userEmail: editForm.userEmail.trim(),
        userPhone: editForm.userPhone.trim(),
      };

      // Backend forbids changing seats or event slot for rejected orders
      if (!isRejected) {
        payload.bookingSeats = Number(editForm.bookingSeats);
        const trimmedSlotId = editForm.activeEventID.trim();
        if (trimmedSlotId) {
          payload.activeEventID = trimmedSlotId;
        }
      }

      const res = await updateTicketOrderDetails(selectedOrder._id, payload);
      const updated = res.order;

      const selectedSlot = eventSlots.find(
        (s) =>
          s._id === (payload.activeEventID || selectedOrder.activeEventID?._id),
      );

      const updatedFields: Partial<TicketOrderItem> = {
        userName: updated?.userName ?? payload.userName,
        userEmail: updated?.userEmail ?? payload.userEmail,
        userPhone: updated?.userPhone ?? payload.userPhone,
        ...(!isRejected && {
          bookingSeats: updated?.bookingSeats ?? payload.bookingSeats,
          priceTotal: updated?.priceTotal ?? selectedOrder.priceTotal,
          activeEventID: selectedSlot
            ? {
                _id: selectedSlot._id,
                date: selectedSlot.date,
                price: selectedSlot.price,
              }
            : selectedOrder.activeEventID
              ? {
                  ...selectedOrder.activeEventID,
                  _id: payload.activeEventID || selectedOrder.activeEventID._id,
                }
              : undefined,
        }),
      };

      setSelectedOrder((prev) => (prev ? { ...prev, ...updatedFields } : prev));
      setItems((prev) =>
        prev.map((order) =>
          order._id === selectedOrder._id
            ? { ...order, ...updatedFields }
            : order,
        ),
      );

      setIsEditing(false);
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        alert(err.response?.data?.message || t("Failed to save changes"));
      } else {
        alert(t("Failed to save changes"));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const fromItem = total === 0 ? 0 : (page - 1) * limit + 1;
  const toItem = Math.min(page * limit, total);

  const currentSlotId = selectedOrder?.activeEventID?._id;
  const hasCurrentSlotInList =
    currentSlotId && eventSlots.some((s) => s._id === currentSlotId);

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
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
                {total > 0 ? `${fromItem}–${toItem} / ${total}` : `0 / 0`}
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

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search
              size={15}
              className="absolute left-3.5 top-3 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Search placeholder")}
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600 transition"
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
            <option value="all">{t("All")}</option>
            <option value="new">{t("new")}</option>
            <option value="accept">{t("accept")}</option>
            <option value="reject">{t("reject")}</option>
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
                            onClick={() => openDetails(order)}
                            title={t("View Details")}
                            className="inline-flex items-center justify-center p-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition cursor-pointer"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(order)}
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

        {/* Standardized Pagination */}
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

      {/* Modal: Order Details & Edit */}
      <Dialog
        open={isModalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) setIsEditing(false);
        }}
      >
        <DialogContent className="max-w-xl rounded-3xl">
          <DialogHeader>
            <div className="flex items-center justify-between pr-6">
              <DialogTitle className="text-xl font-black text-slate-900">
                {t("Order Details")}
              </DialogTitle>
              {selectedOrder && !isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-blue-600 cursor-pointer"
                >
                  <Pencil size={13} />
                  {t("Edit")}
                </button>
              )}
            </div>
          </DialogHeader>

          {selectedOrder && !isEditing && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200/80 text-sm">
                <div>
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    {t("Order ID")}
                  </p>
                  <p className="font-mono font-bold text-slate-900 mt-0.5 break-all">
                    {selectedOrder._id}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    {t("Status")}
                  </p>
                  <span
                    className={`inline-flex mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${
                      STATUS_BADGE[selectedOrder.status]
                    }`}
                  >
                    {t(selectedOrder.status)}
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    {t("Customer")}
                  </p>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {selectedOrder.userName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {selectedOrder.userEmail}
                  </p>
                  {selectedOrder.userPhone && (
                    <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                      {selectedOrder.userPhone}
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    {t("Seats")}
                  </p>
                  <p className="font-black text-slate-900 mt-0.5 tabular-nums">
                    {selectedOrder.bookingSeats}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    {t("Event slot ID")}
                  </p>
                  <p className="font-mono text-xs text-slate-700 mt-0.5">
                    {selectedOrder.activeEventID?._id || "—"}
                    {selectedOrder.activeEventID?.date
                      ? ` · ${new Date(
                          selectedOrder.activeEventID.date,
                        ).toLocaleDateString(locale)}`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  {selectedOrder.status === "new" && (
                    <button
                      type="button"
                      disabled={updatingId === selectedOrder._id}
                      onClick={() =>
                        handleStatusChange(selectedOrder._id, "accept")
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer"
                    >
                      {updatingId === selectedOrder._id ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <CheckCircle2 size={15} />
                      )}
                      {t("accept")}
                    </button>
                  )}
                  {selectedOrder.status !== "reject" && (
                    <button
                      type="button"
                      disabled={updatingId === selectedOrder._id}
                      onClick={() =>
                        handleStatusChange(selectedOrder._id, "reject")
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-60 transition cursor-pointer"
                    >
                      {updatingId === selectedOrder._id ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <XCircle size={15} />
                      )}
                      {t("reject")}
                    </button>
                  )}
                </div>

                <p className="text-xl font-black text-slate-900 tabular-nums">
                  {t("Total")}: €{selectedOrder.priceTotal}
                </p>
              </div>
            </div>
          )}

          {selectedOrder && isEditing && (
            <form onSubmit={handleSaveDetails} className="space-y-4 text-sm">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t("User name")}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={editForm.userName}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, userName: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t("User email")}
                  </label>
                  <input
                    type="email"
                    required
                    value={editForm.userEmail}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, userEmail: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t.has("User phone") ? t("User phone") : "Phone (optional)"}
                  </label>
                  <input
                    type="tel"
                    placeholder="+31 6 12345678"
                    pattern="^\+?[\d\s\-()]{7,20}$"
                    value={editForm.userPhone}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, userPhone: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t("Seats")}
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    disabled={selectedOrder.status === "reject"}
                    value={editForm.bookingSeats}
                    onChange={(e) =>
                      setEditForm((p) => ({
                        ...p,
                        bookingSeats: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t("Event slot ID")}
                </label>
                <select
                  disabled={selectedOrder.status === "reject" || slotsLoading}
                  value={editForm.activeEventID}
                  onChange={(e) =>
                    setEditForm((p) => ({
                      ...p,
                      activeEventID: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                >
                  {!hasCurrentSlotInList &&
                    selectedOrder.activeEventID?._id && (
                      <option value={selectedOrder.activeEventID._id}>
                        {selectedOrder.activeEventID.date
                          ? new Date(
                              selectedOrder.activeEventID.date,
                            ).toLocaleDateString(locale)
                          : selectedOrder.activeEventID._id}
                        {selectedOrder.activeEventID.price !== undefined
                          ? ` · €${selectedOrder.activeEventID.price}`
                          : ""}
                      </option>
                    )}

                  {eventSlots.map((slot) => {
                    const dateLabel = slot.date
                      ? new Date(slot.date).toLocaleDateString(locale)
                      : slot._id;
                    const timeLabel = slot.time ? ` ${slot.time}` : "";
                    const priceLabel =
                      slot.price !== undefined ? ` · €${slot.price}` : "";
                    const seatsLabel =
                      slot.vacancies !== undefined
                        ? ` · ${slot.vacancies} free`
                        : "";

                    return (
                      <option key={slot._id} value={slot._id}>
                        {`${dateLabel}${timeLabel}${priceLabel}${seatsLabel}`}
                      </option>
                    );
                  })}
                </select>
                {slotsLoading && (
                  <p className="mt-1 text-[11px] text-slate-400">
                    {t("Loading")}...
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  {t("Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  <Save size={14} />
                  {isSaving ? t("Saving") : t("Save")}
                </button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
