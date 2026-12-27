"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { useLocale, useTranslations } from "next-intl";
import { Pencil, Save } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/UI/Dialog/dialog";
import { Button } from "@/components/UI/Button/Button";
import { Input } from "@/components/UI/Input/Input";
import { Textarea } from "@/components/UI/Textarea/textarea";
import { updateServiceRequestDetails } from "@/helper/api/cabinetOrdersApi";
import type {
  EditFormState,
  ServiceRequestItem,
} from "@/helper/types/ordersTable";

interface OrderDetailsDialogProps {
  order: ServiceRequestItem | null;
  open: boolean;
  initialEditMode: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: (updated: ServiceRequestItem) => void;
}

function buildFormState(order: ServiceRequestItem): EditFormState {
  return {
    title: order.title || "",
    description: order.description || "",
    urgency: order.urgency || "scheduled",
    scheduledDate: order.scheduledDate
      ? new Date(order.scheduledDate).toISOString().slice(0, 10)
      : "",
    estimatedBudget:
      order.estimatedBudget !== undefined ? String(order.estimatedBudget) : "",
    agreedPrice:
      order.agreedPrice !== undefined ? String(order.agreedPrice) : "",
    address: order.location?.address || "",
    city: order.location?.city || "",
    postalCode: order.location?.postalCode || "",
    clientName: order.clientContact?.name || "",
    clientPhone: order.clientContact?.phone || "",
    preferredMessenger: order.clientContact?.preferredMessenger || "phone",
  };
}

export function OrderDetailsDialog({
  order,
  open,
  initialEditMode,
  onOpenChange,
  onUpdated,
}: OrderDetailsDialogProps) {
  const t = useTranslations("incomingOrders");
  const locale = useLocale();

  const [isEditing, setIsEditing] = useState(initialEditMode);
  const [isSaving, setIsSaving] = useState(false);
  const [editForm, setEditForm] = useState<EditFormState>(() =>
    order
      ? buildFormState(order)
      : {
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
        },
  );

  useEffect(() => {
    if (order && open) {
      setEditForm(buildFormState(order));
      setIsEditing(initialEditMode);
    }
  }, [order, open, initialEditMode]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;

    setIsSaving(true);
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
      const res = await updateServiceRequestDetails(order._id, payload);
      onUpdated({ ...order, ...res.serviceRequest });
      setIsEditing(false);
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        alert(err.response?.data?.message || t("saveError"));
      } else {
        alert(t("saveError"));
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen);
        if (!nextOpen) setIsEditing(false);
      }}
    >
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl">
        <DialogHeader>
          <div className="flex items-center justify-between pr-6">
            <DialogTitle className="text-xl font-black text-slate-900">
              {order?.requestCode}
            </DialogTitle>
            {!isEditing && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(true)}
              >
                <Pencil size={13} />
                {t("actionEdit")}
              </Button>
            )}
          </div>
        </DialogHeader>

        {order && !isEditing && (
          <div className="space-y-5 text-sm">
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-2">
              <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                {t("fieldDescription")}
              </p>
              <p className="font-bold text-slate-900">{order.title}</p>
              <p className="text-slate-700 whitespace-pre-wrap">
                {order.description}
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-1">
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  {t("colClient")}
                </p>
                <p className="font-bold text-slate-900">
                  {order.clientContact?.name || "—"}
                </p>
                <p className="text-slate-600 tabular-nums">
                  {order.clientContact?.phone || "—"}
                </p>
                <p className="text-xs text-slate-500">
                  {order.clientContact?.preferredMessenger || "phone"}
                </p>
              </div>

              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-1">
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  {t("fieldAddress")}
                </p>
                <p className="font-bold text-slate-900">
                  {order.location?.address || "—"}
                </p>
                <p className="text-slate-600">
                  {[order.location?.postalCode, order.location?.city]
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
                  {order.estimatedBudget ? `€${order.estimatedBudget}` : "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  {t("fieldAgreedPrice")}
                </p>
                <p className="font-black text-emerald-700 tabular-nums">
                  {order.agreedPrice ? `€${order.agreedPrice}` : "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  {t("fieldScheduledDate")}
                </p>
                <p className="font-bold text-slate-900 tabular-nums">
                  {order.scheduledDate
                    ? new Date(order.scheduledDate).toLocaleDateString(locale)
                    : "—"}
                </p>
              </div>
            </div>
          </div>
        )}

        {order && isEditing && (
          <form onSubmit={handleSave} className="space-y-4 text-sm">
            <Input
              id="order-edit-title"
              label={t("fieldTitle")}
              type="text"
              required
              value={editForm.title}
              onChange={(e) =>
                setEditForm((p) => ({ ...p, title: e.target.value }))
              }
            />

            <Textarea
              id="order-edit-description"
              label={t("fieldDescription")}
              rows={3}
              required
              value={editForm.description}
              onChange={(e) =>
                setEditForm((p) => ({ ...p, description: e.target.value }))
              }
            />

            <div className="grid sm:grid-cols-2 gap-3">
              <Input
                id="order-edit-address"
                label={t("fieldAddress")}
                type="text"
                value={editForm.address}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, address: e.target.value }))
                }
              />
              <Input
                id="order-edit-city"
                label={t("fieldCity")}
                type="text"
                value={editForm.city}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, city: e.target.value }))
                }
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <Input
                id="order-edit-client-name"
                label={t("fieldClientName")}
                type="text"
                value={editForm.clientName}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, clientName: e.target.value }))
                }
              />
              <Input
                id="order-edit-client-phone"
                label={t("fieldClientPhone")}
                type="tel"
                value={editForm.clientPhone}
                onChange={(e) =>
                  setEditForm((p) => ({
                    ...p,
                    clientPhone: e.target.value.replace(/[^\d+\s()-]/g, ""),
                  }))
                }
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <Input
                id="order-edit-budget"
                label={t("fieldBudget")}
                type="number"
                min="0"
                value={editForm.estimatedBudget}
                onChange={(e) =>
                  setEditForm((p) => ({
                    ...p,
                    estimatedBudget: e.target.value,
                  }))
                }
              />
              <Input
                id="order-edit-agreed-price"
                label={t("fieldAgreedPrice")}
                type="number"
                min="0"
                value={editForm.agreedPrice}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, agreedPrice: e.target.value }))
                }
              />
              <Input
                id="order-edit-scheduled-date"
                label={t("fieldScheduledDate")}
                type="date"
                value={editForm.scheduledDate}
                onChange={(e) =>
                  setEditForm((p) => ({
                    ...p,
                    scheduledDate: e.target.value,
                  }))
                }
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(false)}
              >
                {t("cloneCancelBtn")}
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isSaving}
              >
                {!isSaving && <Save size={14} />}
                {isSaving ? t("saving") : t("saveBtn")}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
