"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Loader2, Pencil, Save, XCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/UI/Dialog/dialog";
import { updateTicketOrderDetails } from "@/helper/api/cabinetOrdersApi";
import type { Lang } from "@/helper/types/common";
import {
  STATUS_BADGE,
  type EditTicketForm,
  type EventSlotOption,
  type TicketOrderItem,
} from "@/helper/types/ticketOrders";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3030/api";

interface TicketOrderDetailsDialogProps {
  order: TicketOrderItem | null;
  open: boolean;
  initialEditMode: boolean;
  token?: string;
  updatingId: string | null;
  onOpenChange: (open: boolean) => void;
  onStatusChange: (
    orderId: string,
    newStatus: "new" | "accept" | "reject",
  ) => void;
  onUpdated: (orderId: string, fields: Partial<TicketOrderItem>) => void;
}

export function TicketOrderDetailsDialog({
  order,
  open,
  initialEditMode,
  token,
  updatingId,
  onOpenChange,
  onStatusChange,
  onUpdated,
}: TicketOrderDetailsDialogProps) {
  const t = useTranslations("ticketOrders");
  const locale = useLocale() as Lang;

  const [isEditing, setIsEditing] = useState(initialEditMode);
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

  useEffect(() => {
    if (!order || !open) return;
    setIsEditing(initialEditMode);
    setEventSlots([]);
    setEditForm({
      userName: order.userName || "",
      userEmail: order.userEmail || "",
      userPhone: order.userPhone || "",
      bookingSeats: String(order.bookingSeats ?? 1),
      activeEventID:
        typeof order.activeEventID === "string"
          ? order.activeEventID
          : order.activeEventID?._id || "",
    });
  }, [order, open, initialEditMode]);

  useEffect(() => {
    const eventId = order?.eventId?._id;
    if (!open || !isEditing || !eventId) return;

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
  }, [open, isEditing, order?.eventId?._id, token]);

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;

    const isRejected = order.status === "reject";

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

      if (!isRejected) {
        payload.bookingSeats = Number(editForm.bookingSeats);
        const trimmedSlotId = editForm.activeEventID.trim();
        if (trimmedSlotId) {
          payload.activeEventID = trimmedSlotId;
        }
      }

      const res = await updateTicketOrderDetails(order._id, payload);
      const updated = res.order;

      const selectedSlot = eventSlots.find(
        (s) => s._id === (payload.activeEventID || order.activeEventID?._id),
      );

      const updatedFields: Partial<TicketOrderItem> = {
        userName: updated?.userName ?? payload.userName,
        userEmail: updated?.userEmail ?? payload.userEmail,
        userPhone: updated?.userPhone ?? payload.userPhone,
        ...(!isRejected && {
          bookingSeats: updated?.bookingSeats ?? payload.bookingSeats,
          priceTotal: updated?.priceTotal ?? order.priceTotal,
          activeEventID: selectedSlot
            ? {
                _id: selectedSlot._id,
                date: selectedSlot.date,
                price: selectedSlot.price,
              }
            : order.activeEventID
              ? {
                  ...order.activeEventID,
                  _id: payload.activeEventID || order.activeEventID._id,
                }
              : undefined,
        }),
      };

      onUpdated(order._id, updatedFields);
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

  const currentSlotId = order?.activeEventID?._id;
  const hasCurrentSlotInList =
    currentSlotId && eventSlots.some((s) => s._id === currentSlotId);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen);
        if (!nextOpen) setIsEditing(false);
      }}
    >
      <DialogContent className="max-w-xl rounded-3xl">
        <DialogHeader>
          <div className="flex items-center justify-between pr-6">
            <DialogTitle className="text-xl font-black text-slate-900">
              {t("Order Details")}
            </DialogTitle>
            {order && !isEditing && (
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

        {order && !isEditing && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200/80 text-sm">
              <div>
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  {t("Order ID")}
                </p>
                <p className="font-mono font-bold text-slate-900 mt-0.5 break-all">
                  {order._id}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  {t("Status")}
                </p>
                <span
                  className={`inline-flex mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${
                    STATUS_BADGE[order.status]
                  }`}
                >
                  {t(order.status)}
                </span>
              </div>
              <div>
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  {t("Customer")}
                </p>
                <p className="font-bold text-slate-900 mt-0.5">
                  {order.userName}
                </p>
                <p className="text-xs text-slate-500">{order.userEmail}</p>
                {order.userPhone && (
                  <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                    {order.userPhone}
                  </p>
                )}
              </div>
              <div>
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  {t("Seats")}
                </p>
                <p className="font-black text-slate-900 mt-0.5 tabular-nums">
                  {order.bookingSeats}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  {t("Event slot ID")}
                </p>
                <p className="font-mono text-xs text-slate-700 mt-0.5">
                  {order.activeEventID?._id || "-"}
                  {order.activeEventID?.date
                    ? ` · ${new Date(
                        order.activeEventID.date,
                      ).toLocaleDateString(locale)}`
                    : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                {order.status === "new" && (
                  <button
                    type="button"
                    disabled={updatingId === order._id}
                    onClick={() => onStatusChange(order._id, "accept")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer"
                  >
                    {updatingId === order._id ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <CheckCircle2 size={15} />
                    )}
                    {t("accept")}
                  </button>
                )}
                {order.status !== "reject" && (
                  <button
                    type="button"
                    disabled={updatingId === order._id}
                    onClick={() => onStatusChange(order._id, "reject")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-60 transition cursor-pointer"
                  >
                    {updatingId === order._id ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <XCircle size={15} />
                    )}
                    {t("reject")}
                  </button>
                )}
              </div>

              <p className="text-xl font-black text-slate-900 tabular-nums">
                {t("Total")}: €{order.priceTotal}
              </p>
            </div>
          </div>
        )}

        {order && isEditing && (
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
                  {t("User phone")}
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
                  disabled={order.status === "reject"}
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
                disabled={order.status === "reject" || slotsLoading}
                value={editForm.activeEventID}
                onChange={(e) =>
                  setEditForm((p) => ({
                    ...p,
                    activeEventID: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
              >
                {!hasCurrentSlotInList && order.activeEventID?._id && (
                  <option value={order.activeEventID._id}>
                    {order.activeEventID.date
                      ? new Date(order.activeEventID.date).toLocaleDateString(
                          locale,
                        )
                      : order.activeEventID._id}
                    {order.activeEventID.price !== undefined
                      ? ` · €${order.activeEventID.price}`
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
                      ? ` · ${slot.vacancies} ${t("free")}`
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
  );
}
