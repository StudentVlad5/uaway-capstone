"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ClientOrderStatus } from "@/helper/types/serviceRequest";

interface RequestProgressStepperProps {
  status: ClientOrderStatus;
}

function getCurrentStep(status: ClientOrderStatus): number {
  switch (status) {
    case "searching":
      return 2;
    case "accepted":
    case "in_progress":
      return 3;
    case "completed":
      return 5;
    default:
      return 1;
  }
}

export function RequestProgressStepper({
  status,
}: RequestProgressStepperProps) {
  const t = useTranslations("ServiceRequestsPanel.stepper");

  if (status === "cancelled" || status === "no_masters") {
    return null;
  }

  const steps = [
    t("created"),
    t("searching"),
    t("waiting"),
    t("assigned"),
    t("completed"),
  ];
  const current = getCurrentStep(status);

  return (
    <ol className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2 text-xs">
      {steps.map((label, idx) => {
        const done = idx < current;
        const active = idx === current;
        return (
          <li
            key={label}
            className={`inline-flex items-center gap-1.5 font-semibold ${
              done
                ? "text-emerald-700"
                : active
                  ? "text-ua-blue"
                  : "text-slate-400"
            }`}
          >
            <span
              className={`inline-flex h-4 w-4 items-center justify-center rounded-full border ${
                done
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : active
                    ? "border-ua-blue bg-ua-blue/10"
                    : "border-slate-300"
              }`}
            >
              {done && <Check size={10} strokeWidth={3} />}
              {active && (
                <span className="h-1.5 w-1.5 rounded-full bg-ua-blue" />
              )}
            </span>
            <span>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
