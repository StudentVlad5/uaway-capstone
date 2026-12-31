"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { MapPin, Euro, Star, History, Clock, AlertCircle } from "lucide-react";
import { Button } from "@/components/UI/Button/Button";
import { Textarea } from "@/components/UI/Textarea/textarea";
import type { ClientOrderItem } from "@/helper/types/serviceRequest";
import { RequestStatusBadge } from "./RequestStatusBadge";
import { RequestProgressStepper } from "./RequestProgressStepper";
import { RequestContactDetails } from "./RequestContactDetails";

interface ClientRequestCardProps {
  order: ClientOrderItem;
  locale: string;
  isLoading: boolean;
  onComplete: (requestId: string) => void;
  onSubmitReview: (requestId: string, rating: number, comment: string) => void;
}

export function ClientRequestCard({
  order,
  locale,
  isLoading,
  onComplete,
  onSubmitReview,
}: ClientRequestCardProps) {
  const t = useTranslations("ServiceRequestsPanel");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const specName =
    order.assignedSpecialist?.name?.[locale] ||
    order.assignedSpecialist?.name?.uk ||
    order.assignedSpecialist?.name?.en ||
    order.assignedSpecialist?.specialistCode;

  const canSeeContacts =
    order.assignedSpecialist &&
    ["accepted", "in_progress", "completed"].includes(order.status);

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
              {order.requestCode}
            </span>
            <span className="text-xs text-slate-400">
              {new Date(order.createdAt).toLocaleString(locale)}
            </span>
          </div>
          <h3 className="text-xl font-black text-slate-900 mt-2">
            {order.title}
          </h3>
        </div>
        <RequestStatusBadge
          status={order.status}
          label={t(`clientStatus.${order.status}`)}
        />
      </div>

      <RequestProgressStepper status={order.status} />

      {order.dispatchStatus === "PENDING_RETRY" && (
        <div className="flex items-center gap-2 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs font-medium text-amber-900">
          <Clock size={14} className="shrink-0" />
          <span>{t("labels.pendingRetryNotice")}</span>
        </div>
      )}

      {order.dispatchStatus === "FAILED" && (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-medium text-rose-900">
          <AlertCircle size={14} className="shrink-0" />
          <span>
            {t.has("labels.dispatchFailedNotice")
              ? t("labels.dispatchFailedNotice")
              : "Could not complete the specialist search. Please contact support."}
          </span>
        </div>
      )}

      <p className="text-sm text-slate-600">{order.description}</p>

      <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-600">
        <span className="inline-flex items-center gap-1">
          <MapPin size={14} className="text-ua-blue" />
          {order.location.address}
        </span>
        {order.estimatedBudget !== undefined && (
          <span className="inline-flex items-center gap-1">
            <Euro size={14} className="text-nl-red" />
            {t("labels.budget")}: €{order.estimatedBudget}
          </span>
        )}
      </div>

      {canSeeContacts && order.assignedSpecialist && (
        <RequestContactDetails
          title={`${t("labels.executor")}: ${specName} (${order.assignedSpecialist.specialistCode})`}
          phone={order.assignedSpecialist.phone}
          email={order.assignedSpecialist.email}
        >
          {order.status !== "completed" && (
            <div className="pt-2">
              <Button
                type="button"
                size="sm"
                isLoading={isLoading}
                onClick={() => onComplete(order._id)}
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold"
              >
                {t("labels.confirmCompletion")}
              </Button>
            </div>
          )}
        </RequestContactDetails>
      )}

      {order.dispatchHistory && order.dispatchHistory.length > 0 && (
        <div className="bg-slate-50 rounded-2xl p-3.5 text-xs space-y-1.5">
          <div className="font-bold text-slate-700 flex items-center gap-1.5">
            <History size={14} />
            <span>{t("labels.dispatchHistory")}</span>
          </div>
          {order.dispatchHistory.map((h, i) => (
            <div
              key={`${h.specialistCode}-${i}`}
              className="flex items-center justify-between text-slate-600 pl-5"
            >
              <span>
                {t("labels.candidate")} {h.specialistCode}
              </span>
              <span className="font-semibold">
                {h.outcome === "accepted" && t("labels.historyAccepted")}
                {h.outcome === "declined" && t("labels.historyDeclined")}
                {h.outcome === "expired" && t("labels.historyExpired")}
                {h.outcome === "pending" && t("labels.historyPending")}
              </span>
            </div>
          ))}
        </div>
      )}

      {order.status === "completed" && !order.review?.rating && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3">
          <p className="text-xs font-black uppercase text-amber-900">
            {t("labels.rateWork")}
          </p>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className="p-1 cursor-pointer"
              >
                <Star
                  size={22}
                  className={
                    star <= rating
                      ? "text-amber-500 fill-amber-500"
                      : "text-slate-300"
                  }
                />
              </button>
            ))}
          </div>
          <Textarea
            rows={2}
            placeholder={t("labels.reviewPlaceholder")}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="border-amber-300 bg-white focus:border-amber-500 focus:ring-amber-200"
          />
          <Button
            type="button"
            size="sm"
            isLoading={isLoading}
            onClick={() => onSubmitReview(order._id, rating, comment)}
            className="bg-amber-600 hover:bg-amber-700 text-white font-bold"
          >
            {t("labels.sendReview")}
          </Button>
        </div>
      )}

      {order.review?.rating && (
        <div className="text-xs text-slate-600 flex items-center gap-2 bg-slate-50 p-3 rounded-xl">
          <Star size={14} className="text-amber-500 fill-amber-500" />
          <span className="font-bold">
            {t("labels.yourRating")}: {order.review.rating}/5
          </span>
          {order.review.comment && <span>- «{order.review.comment}»</span>}
        </div>
      )}
    </div>
  );
}
