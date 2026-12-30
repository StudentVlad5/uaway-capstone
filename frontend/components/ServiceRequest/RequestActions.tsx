"use client";

import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/UI/Button/Button";

interface RequestActionsProps {
  isLoading: boolean;
  onAccept: () => void;
  onDecline: (setBusy: boolean) => void;
}

export function RequestActions({
  isLoading,
  onAccept,
  onDecline,
}: RequestActionsProps) {
  const t = useTranslations("ServiceRequestsPanel.labels");

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3">
      <p className="text-xs text-amber-900 font-medium flex items-center gap-1.5">
        <Clock size={14} />
        {t("phoneUnlockHint")}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          isLoading={isLoading}
          onClick={onAccept}
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase"
        >
          {!isLoading && <CheckCircle2 size={16} />}
          {t("acceptOrder")}
        </Button>
        <Button
          type="button"
          variant="danger"
          size="sm"
          isLoading={isLoading}
          onClick={() => onDecline(false)}
          className="px-4 py-2.5 font-bold"
        >
          {!isLoading && <XCircle size={16} />}
          {t("decline")}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          isLoading={isLoading}
          onClick={() => onDecline(true)}
          className="px-4 py-2.5 bg-slate-700 hover:bg-slate-800 text-white font-bold"
        >
          {t("declineAndBusy")}
        </Button>
      </div>
    </div>
  );
}
