"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";

interface TicketOrdersFiltersProps {
  search: string;
  statusFilter: string;
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (value: string) => void;
}

export function TicketOrdersFilters({
  search,
  statusFilter,
  onSearchChange,
  onStatusFilterChange,
}: TicketOrdersFiltersProps) {
  const t = useTranslations("ticketOrders");

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative flex-1 min-w-[220px] max-w-sm">
        <Search size={15} className="absolute left-3.5 top-3 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t("Search placeholder")}
          className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600 transition"
        />
      </div>

      <select
        value={statusFilter}
        onChange={(e) => onStatusFilterChange(e.target.value)}
        className="px-3.5 py-2 text-sm font-semibold text-slate-700 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600 transition cursor-pointer"
      >
        <option value="all">{t("All")}</option>
        <option value="new">{t("new")}</option>
        <option value="accept">{t("accept")}</option>
        <option value="reject">{t("reject")}</option>
      </select>
    </div>
  );
}
