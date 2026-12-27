"use client";

import { cn } from "@/lib/utils";

export type UnifiedStatus =
  | "searching"
  | "pending"
  | "new"
  | "accepted"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "rejected"
  | "expired"
  | "no_masters"
  | "disputed";

const STATUS_STYLES: Record<string, string> = {
  searching: "bg-sky-50 text-sky-700 border-sky-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  new: "bg-blue-50 text-blue-700 border-blue-200",
  accepted: "bg-emerald-50 text-emerald-700 border-emerald-200",
  confirmed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  in_progress: "bg-indigo-50 text-indigo-700 border-indigo-200",
  completed: "bg-slate-100 text-slate-700 border-slate-300",
  cancelled: "bg-rose-50 text-rose-700 border-rose-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
  expired: "bg-orange-50 text-orange-700 border-orange-200",
  no_masters: "bg-slate-100 text-slate-600 border-slate-200",
  disputed: "bg-purple-50 text-purple-700 border-purple-200",
};

interface StatusBadgeProps {
  status: string;
  label?: string;
  className?: string;
}

export default function StatusBadge({
  status,
  label,
  className,
}: StatusBadgeProps) {
  const style =
    STATUS_STYLES[status] || "bg-slate-100 text-slate-700 border-slate-200";

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        style,
        className,
      )}
    >
      {label ?? status.replace(/_/g, " ")}
    </span>
  );
}
