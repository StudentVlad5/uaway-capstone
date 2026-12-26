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
  Save,
  ChevronLeft,
  ChevronRight,
  Wrench,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/UI/Dialog/dialog";
import {
  getIncomingServiceRequests,
  getAllServiceRequestsAdmin,
  updateServiceRequestStatus,
  updateServiceRequestDetails,
  cloneServiceRequestToSpecialist,
  searchSpecialistsForClone,
} from "@/helper/api/cabinetOrdersApi";

interface SpecialistRef {
  _id: string;
  specialistCode?: string;
  name?: Record<string, string>;
  email?: string;
  phone?: string;
}

interface ServiceRequestItem {
  _id: string;
  requestCode: string;
  title: string;
  description: string;
  status: string;
  urgency: string;
  scheduledDate?: string | null;
  estimatedBudget?: number;
  agreedPrice?: number;
  createdAt: string;
  notificationStatus?: "pending" | "sent" | "failed";
  location?: {
    city?: string;
    address?: string;
    postalCode?: string;
  };
  clientContact?: {
    name?: string;
    phone?: string;
    preferredMessenger?: string;
  };
  assignedSpecialist?: SpecialistRef | null;
  currentOfferSpecialist?: SpecialistRef | null;
}

interface EditFormState {
  title: string;
  description: string;
  urgency: string;
  scheduledDate: string;
  estimatedBudget: string;
  agreedPrice: string;
  address: string;
  city: string;
  postalCode: string;
  clientName: string;
  clientPhone: string;
  preferredMessenger: string;
}

const STATUS_BADGE: Record<string, string> = {
  searching: "bg-amber-100 text-amber-800 border-amber-200",
  accepted: "bg-blue-100 text-blue-800 border-blue-200",
  in_progress: "bg-indigo-100 text-indigo-800 border-indigo-200",
  completed: "bg-emerald-100 text-emerald-800 border-emerald-200",
  cancelled: "bg-slate-200 text-slate-700 border-slate-300",
  no_masters: "bg-red-100 text-red-700 border-red-200",
  disputed: "bg-rose-100 text-rose-800 border-rose-200",
};

const KNOWN_STATUSES = [
  "searching",
  "accepted",
  "in_progress",
  "completed",
  "cancelled",
  "no_masters",
  "disputed",
] as const;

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

  const [specialistQuery, setSpecialistQuery] = useState("");
  const [specialistOptions, setSpecialistOptions] = useState<SpecialistRef[]>(
    [],
  );
  const [isSearchingSpecs, setIsSearchingSpecs] = useState(false);

  // Clone modal (admin)
  const [cloneTarget, setCloneTarget] = useState<ServiceRequestItem | null>(
    null,
  );
  const [newSpecialistId, setNewSpecialistId] = useState("");
  const [cancelOriginal, setCancelOriginal] = useState(true);
  const [isCloning, setIsCloning] = useState(false);

  // Details & Edit modal
  const [selectedOrder, setSelectedOrder] = useState<ServiceRequestItem | null>(
    null,
  );
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSavingDetails, setIsSavingDetails] = useState(false);
  const [editForm, setEditForm] = useState<EditFormState>({
    title: "",
    description: "",
    urgency: "scheduled",
    scheduledDate: "",
    estimatedBudget: "",
    agreedPrice: "",
    address: "",
    city: "",
    postalCode: "",
    clientName: "",
    clientPhone: "",
    preferredMessenger: "phone",
  });

  const limit = 10;

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!cloneTarget) return;
    const timer = setTimeout(async () => {
      setIsSearchingSpecs(true);
      try {
        const data = await searchSpecialistsForClone(specialistQuery.trim());
        setSpecialistOptions(data.items || []);
      } catch {
        setSpecialistOptions([]);
      } finally {
        setIsSearchingSpecs(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [cloneTarget, specialistQuery]);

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

      if (selectedOrder && selectedOrder._id === id) {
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

  const openDetailsModal = (order: ServiceRequestItem) => {
    setSelectedOrder(order);
    setIsEditing(false);
    setEditForm({
      title: order.title || "",
      description: order.description || "",
      urgency: order.urgency || "scheduled",
      scheduledDate: order.scheduledDate
        ? new Date(order.scheduledDate).toISOString().slice(0, 10)
        : "",
      estimatedBudget:
        order.estimatedBudget !== undefined
          ? String(order.estimatedBudget)
          : "",
      agreedPrice:
        order.agreedPrice !== undefined ? String(order.agreedPrice) : "",
      address: order.location?.address || "",
      city: order.location?.city || "",
      postalCode: order.location?.postalCode || "",
      clientName: order.clientContact?.name || "",
      clientPhone: order.clientContact?.phone || "",
      preferredMessenger: order.clientContact?.preferredMessenger || "phone",
    });
    setIsDetailsOpen(true);
  };

  const openEditModal = (order: ServiceRequestItem) => {
    openDetailsModal(order);
    setIsEditing(true);
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setIsSavingDetails(true);
    try {
      const payload = {
        title: editForm.title.trim(),
        description: editForm.description.trim(),
        urgency: editForm.urgency,
        scheduledDate: editForm.scheduledDate || null,
        estimatedBudget: editForm.estimatedBudget
          ? Number(editForm.estimatedBudget)
          : undefined,
        agreedPrice: editForm.agreedPrice
          ? Number(editForm.agreedPrice)
          : undefined,
        location: {
          address: editForm.address.trim(),
          city: editForm.city.trim(),
          postalCode: editForm.postalCode.trim(),
        },
        clientContact: {
          name: editForm.clientName.trim(),
          phone: editForm.clientPhone.trim(),
          preferredMessenger: editForm.preferredMessenger,
        },
      };
      const res = await updateServiceRequestDetails(selectedOrder._id, payload);
      setSelectedOrder({
        ...selectedOrder,
        ...res.serviceRequest,
      });
      setIsEditing(false);
      setItems((prev) =>
        prev.map((item) =>
          item._id === selectedOrder._id
            ? { ...item, ...res.serviceRequest }
            : item,
        ),
      );
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        alert(err.response?.data?.message || t("saveError"));
      } else {
        alert(t("saveError"));
      }
    } finally {
      setIsSavingDetails(false);
    }
  };

  const handleCloneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloneTarget || !newSpecialistId.trim()) return;
    setIsCloning(true);
    try {
      await cloneServiceRequestToSpecialist(cloneTarget._id, {
        targetSpecialistId: newSpecialistId.trim(),
        cancelOriginal,
      });
      setCloneTarget(null);
      setNewSpecialistId("");
      setSpecialistQuery("");
      await loadOrders();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        alert(err.response?.data?.message || t("cloneError"));
      } else {
        alert(t("cloneError"));
      }
    } finally {
      setIsCloning(false);
    }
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

          <button
            type="button"
            onClick={loadOrders}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
            <span>{t("refresh")}</span>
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
              placeholder={t("searchPlaceholder")}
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

        {/* Table: показуємо великий спінер лише при першому завантаженні */}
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
                          {item.location?.city || "—"}
                          {item.estimatedBudget
                            ? ` · €${item.estimatedBudget}`
                            : ""}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-middle text-xs">
                        <div className="font-semibold text-slate-800">
                          {item.clientContact?.name || "—"}
                        </div>
                        <div className="text-slate-500 tabular-nums">
                          {item.clientContact?.phone || "—"}
                        </div>
                      </td>

                      {mode === "admin" && (
                        <td className="px-4 py-3.5 align-middle text-xs">
                          <div className="font-semibold text-slate-800">
                            {spec?.name?.[locale] ||
                              spec?.name?.uk ||
                              spec?.name?.en ||
                              "—"}
                          </div>
                          <div className="font-mono text-[11px] text-slate-400">
                            {spec?.specialistCode || ""}
                          </div>
                        </td>
                      )}

                      <td className="px-4 py-3.5 align-middle">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide border ${
                            STATUS_BADGE[item.status] ||
                            "bg-slate-100 text-slate-700 border-slate-200"
                          }`}
                        >
                          {getStatusLabel(item.status)}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 align-middle text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDetailsModal(item)}
                            title={t("actionDetails")}
                            className="inline-flex items-center justify-center p-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition cursor-pointer"
                          >
                            <Eye size={14} />
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            title={t("actionEdit")}
                            className="inline-flex items-center justify-center p-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition cursor-pointer"
                          >
                            <Pencil size={14} />
                          </button>

                          {item.status === "searching" && (
                            <button
                              type="button"
                              disabled={isRowUpdating}
                              onClick={() =>
                                handleStatusChange(item._id, "accepted")
                              }
                              title={t("actionAccept")}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer"
                            >
                              {isRowUpdating ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <CheckCircle2 size={14} />
                              )}
                              <span className="hidden xl:inline">
                                {t("actionAccept")}
                              </span>
                            </button>
                          )}

                          {item.status === "accepted" && (
                            <button
                              type="button"
                              disabled={isRowUpdating}
                              onClick={() =>
                                handleStatusChange(item._id, "completed")
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 transition cursor-pointer"
                            >
                              {isRowUpdating && (
                                <Loader2 size={13} className="animate-spin" />
                              )}
                              <span>{t("actionComplete")}</span>
                            </button>
                          )}

                          {item.status !== "cancelled" &&
                            item.status !== "completed" && (
                              <button
                                type="button"
                                disabled={isRowUpdating}
                                onClick={() =>
                                  handleStatusChange(item._id, "cancelled")
                                }
                                title={t("actionCancel")}
                                className="inline-flex items-center justify-center p-1.5 text-xs font-bold rounded-xl border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-60 transition cursor-pointer"
                              >
                                {isRowUpdating ? (
                                  <Loader2 size={14} className="animate-spin" />
                                ) : (
                                  <XCircle size={15} />
                                )}
                              </button>
                            )}

                          {mode === "admin" && (
                            <button
                              type="button"
                              onClick={() => {
                                setCloneTarget(item);
                                setNewSpecialistId("");
                                setSpecialistQuery("");
                              }}
                              title={t("actionCloneTitle")}
                              className="inline-flex items-center justify-center p-1.5 text-xs font-bold rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                            >
                              <Copy size={13} />
                            </button>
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
              <button
                type="button"
                disabled={page === 1 || isLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <ChevronLeft size={15} />
                {t("prev")}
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
                {t("next")}
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Details & Edit Dialog */}
      <Dialog
        open={isDetailsOpen}
        onOpenChange={(open) => {
          setIsDetailsOpen(open);
          if (!open) setIsEditing(false);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl">
          <DialogHeader>
            <div className="flex items-center justify-between pr-6">
              <DialogTitle className="text-xl font-black text-slate-900">
                {selectedOrder?.requestCode}
              </DialogTitle>
              {!isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-blue-600 cursor-pointer"
                >
                  <Pencil size={13} />
                  {t("actionEdit")}
                </button>
              )}
            </div>
          </DialogHeader>

          {selectedOrder && !isEditing && (
            <div className="space-y-5 text-sm">
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-2">
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  {t("fieldDescription")}
                </p>
                <p className="font-bold text-slate-900">
                  {selectedOrder.title}
                </p>
                <p className="text-slate-700 whitespace-pre-wrap">
                  {selectedOrder.description}
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-1">
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    {t("colClient")}
                  </p>
                  <p className="font-bold text-slate-900">
                    {selectedOrder.clientContact?.name || "—"}
                  </p>
                  <p className="text-slate-600 tabular-nums">
                    {selectedOrder.clientContact?.phone || "—"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {selectedOrder.clientContact?.preferredMessenger || "phone"}
                  </p>
                </div>

                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-1">
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    {t("fieldAddress")}
                  </p>
                  <p className="font-bold text-slate-900">
                    {selectedOrder.location?.address || "—"}
                  </p>
                  <p className="text-slate-600">
                    {[
                      selectedOrder.location?.postalCode,
                      selectedOrder.location?.city,
                    ]
                      .filter(Boolean)
                      .join(" ") || "—"}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
                <div>
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    {t("fieldBudget")}
                  </p>
                  <p className="font-black text-slate-900 tabular-nums">
                    {selectedOrder.estimatedBudget
                      ? `€${selectedOrder.estimatedBudget}`
                      : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    {t("fieldAgreedPrice")}
                  </p>
                  <p className="font-black text-emerald-700 tabular-nums">
                    {selectedOrder.agreedPrice
                      ? `€${selectedOrder.agreedPrice}`
                      : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    {t("fieldScheduledDate")}
                  </p>
                  <p className="font-bold text-slate-900 tabular-nums">
                    {selectedOrder.scheduledDate
                      ? new Date(
                          selectedOrder.scheduledDate,
                        ).toLocaleDateString(locale)
                      : "—"}
                  </p>
                </div>
              </div>
            </div>
          )}

          {selectedOrder && isEditing && (
            <form onSubmit={handleSaveDetails} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t("fieldTitle")}
                </label>
                <input
                  type="text"
                  required
                  value={editForm.title}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, title: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t("fieldDescription")}
                </label>
                <textarea
                  rows={3}
                  required
                  value={editForm.description}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, description: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t("fieldAddress")}
                  </label>
                  <input
                    type="text"
                    value={editForm.address}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, address: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t("fieldCity")}
                  </label>
                  <input
                    type="text"
                    value={editForm.city}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, city: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t("fieldClientName")}
                  </label>
                  <input
                    type="text"
                    value={editForm.clientName}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, clientName: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t("fieldClientPhone")}
                  </label>
                  <input
                    type="tel"
                    value={editForm.clientPhone}
                    onChange={(e) =>
                      setEditForm((p) => ({
                        ...p,
                        clientPhone: e.target.value.replace(/[^\d+\s()-]/g, ""),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t("fieldBudget")}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.estimatedBudget}
                    onChange={(e) =>
                      setEditForm((p) => ({
                        ...p,
                        estimatedBudget: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t("fieldAgreedPrice")}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.agreedPrice}
                    onChange={(e) =>
                      setEditForm((p) => ({
                        ...p,
                        agreedPrice: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t("fieldScheduledDate")}
                  </label>
                  <input
                    type="date"
                    value={editForm.scheduledDate}
                    onChange={(e) =>
                      setEditForm((p) => ({
                        ...p,
                        scheduledDate: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  {t("cloneCancelBtn")}
                </button>
                <button
                  type="submit"
                  disabled={isSavingDetails}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  <Save size={14} />
                  {isSavingDetails ? t("saving") : t("saveBtn")}
                </button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Clone modal (admin only) */}
      {cloneTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleCloneSubmit}
            className="w-full max-w-md bg-white rounded-3xl shadow-xl p-6 space-y-4"
          >
            <h3 className="text-lg font-black text-slate-900">
              {t("cloneModalTitle", { code: cloneTarget.requestCode })}
            </h3>
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase text-slate-600">
                {t("cloneSpecialistSearchLabel")}
              </label>
              <input
                type="text"
                value={specialistQuery}
                onChange={(e) => setSpecialistQuery(e.target.value)}
                placeholder={t("cloneSpecialistSearchPlaceholder")}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-blue-600"
              />

              <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                {isSearchingSpecs ? (
                  <div className="p-3 text-xs text-slate-500 flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin" />
                    {t("loading")}
                  </div>
                ) : specialistOptions.length === 0 ? (
                  <div className="p-3 text-xs text-slate-500">{t("empty")}</div>
                ) : (
                  specialistOptions.map((spec) => {
                    const displayName =
                      spec.name?.[locale] ||
                      spec.name?.uk ||
                      spec.name?.en ||
                      spec.email;
                    const selected = newSpecialistId === spec._id;
                    return (
                      <button
                        key={spec._id}
                        type="button"
                        onClick={() => setNewSpecialistId(spec._id)}
                        className={`w-full text-left px-3 py-2 text-xs transition cursor-pointer ${
                          selected
                            ? "bg-blue-50 border-l-4 border-blue-600"
                            : "hover:bg-slate-50"
                        }`}
                      >
                        <div className="font-bold text-slate-900">
                          {displayName}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {spec.specialistCode}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={cancelOriginal}
                onChange={(e) => setCancelOriginal(e.target.checked)}
              />
              {t("cloneCancelOriginal")}
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCloneTarget(null)}
                className="px-4 py-2 text-sm font-semibold rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                {t("cloneCancelBtn")}
              </button>
              <button
                type="submit"
                disabled={isCloning || !newSpecialistId}
                className="px-4 py-2 text-sm font-bold rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {isCloning ? t("cloneSubmitting") : t("cloneSubmitBtn")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
