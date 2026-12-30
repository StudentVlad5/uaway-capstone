"use client";

import { useTranslations } from "next-intl";
import { MapPin, Euro, ShieldAlert, Play } from "lucide-react";
import { Button } from "@/components/UI/Button/Button";
import type { SpecialistOrderItem } from "@/helper/types/serviceRequest";
import { RequestStatusBadge } from "./RequestStatusBadge";
import { RequestContactDetails } from "./RequestContactDetails";
import { RequestActions } from "./RequestActions";

interface SpecialistRequestCardProps {
  job: SpecialistOrderItem;
  isLoading: boolean;
  onRespond: (
    requestId: string,
    action: "accept" | "decline",
    setBusy?: boolean,
  ) => void;
  onStartWork: (requestId: string) => void;
  onComplete: (requestId: string) => void;
}

export function SpecialistRequestCard({
  job,
  isLoading,
  onRespond,
  onStartWork,
  onComplete,
}: SpecialistRequestCardProps) {
  const t = useTranslations("ServiceRequestsPanel");
  const isAccepted =
    job.myOutcome === "accepted" || job.myOutcome === "completed";
  const isPending = job.myOutcome === "pending";

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
              {job.requestCode}
            </span>
            {job.myAttemptMeta?.distanceKm !== undefined && (
              <span className="text-xs font-bold text-ua-blue">
                ~{job.myAttemptMeta.distanceKm} {t("labels.km")}
              </span>
            )}
          </div>
          <h3 className="text-xl font-black text-slate-900 mt-2">
            {job.title}
          </h3>
        </div>
        <RequestStatusBadge
          status={job.myOutcome}
          label={t(`specialistOutcome.${job.myOutcome}`)}
        />
      </div>

      <p className="text-sm text-slate-600">{job.description}</p>

      <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-600">
        <span className="inline-flex items-center gap-1">
          <MapPin size={14} className="text-ua-blue" />
          {job.location?.address ?? job.city ?? "-"}
        </span>
        {job.estimatedBudget !== undefined && (
          <span className="inline-flex items-center gap-1">
            <Euro size={14} className="text-nl-red" />
            {t("labels.estimated")}: €{job.estimatedBudget}
          </span>
        )}
      </div>

      {isAccepted && job.clientContact ? (
        <RequestContactDetails
          title={`${t("labels.clientContacts")}: ${job.clientContact.name}`}
          phone={job.clientContact.phone}
          preferredMessenger={job.clientContact.preferredMessenger}
        >
          {job.myOutcome === "accepted" && (
            <div className="flex flex-wrap gap-2 pt-2">
              {job.status === "accepted" && (
                <Button
                  type="button"
                  size="sm"
                  isLoading={isLoading}
                  onClick={() => onStartWork(job._id)}
                  className="bg-ua-blue hover:bg-ua-blue/90 text-white font-bold"
                >
                  {!isLoading && <Play size={14} />}
                  {t("labels.startWork")}
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                isLoading={isLoading}
                onClick={() => onComplete(job._id)}
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold"
              >
                {t("labels.markCompleted")}
              </Button>
            </div>
          )}
        </RequestContactDetails>
      ) : isPending ? (
        <RequestActions
          isLoading={isLoading}
          onAccept={() => onRespond(job._id, "accept")}
          onDecline={(setBusy) => onRespond(job._id, "decline", setBusy)}
        />
      ) : (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs text-slate-500 flex items-center gap-2">
          <ShieldAlert size={15} className="text-slate-400 shrink-0" />
          <span>{t("labels.contactsUnavailable")}</span>
        </div>
      )}
    </div>
  );
}
