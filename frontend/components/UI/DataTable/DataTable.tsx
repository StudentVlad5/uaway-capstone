"use client";

import { useMemo, useState } from "react";
import {
  Search,
  SlidersHorizontal,
  RotateCcw,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { DataTableColumn, DataTableProps } from "@/helper/types/dataTable";
import { useTranslations } from "next-intl";

/** Recursively extracts all primitive values from an object for deep search */
function flattenValues(value: unknown, visited = new WeakSet()): string {
  if (value === null || value === undefined) return "";
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => flattenValues(item, visited)).join(" ");
  }
  if (typeof value === "object") {
    if (visited.has(value as object)) return "";
    visited.add(value as object);
    return Object.values(value as Record<string, unknown>)
      .map((val) => flattenValues(val, visited))
      .join(" ");
  }
  return "";
}

export function DataTable<T>({
  data,
  columns,
  rowKey,
  isLoading = false,
  defaultPageSize = 15,
  pageSizeOptions = [10, 15, 25, 50, 100],
  searchPlaceholder,
  emptyMessage,
  filters = [],
  toolbarActions,
}: DataTableProps<T>) {
  const t = useTranslations("dataTable");
  if (searchPlaceholder) {
    searchPlaceholder = searchPlaceholder;
  } else {
    searchPlaceholder = t("Search by any parameter...");
  }
  if (emptyMessage) {
    emptyMessage = emptyMessage;
  } else {
    emptyMessage = t("No records found");
  }

  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilters, setActiveFilters] = useState<Record<string, string>>(
    {},
  );
  const [showFilters, setShowFilters] = useState(true);
  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: "asc" | "desc";
  } | null>(null);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [currentPage, setCurrentPage] = useState(1);

  const hasActiveConditions =
    searchQuery.trim().length > 0 ||
    Object.values(activeFilters).some((val) => Boolean(val)) ||
    sortConfig !== null;

  const handleResetFilters = () => {
    setSearchQuery("");
    setActiveFilters({});
    setSortConfig(null);
    setCurrentPage(1);
  };

  const handleSort = (col: DataTableColumn<T>) => {
    if (!col.sortValue) return;
    setCurrentPage(1);
    setSortConfig((prev) => {
      if (!prev || prev.key !== col.key) {
        return { key: col.key, direction: "asc" };
      }
      if (prev.direction === "asc") {
        return { key: col.key, direction: "desc" };
      }
      return null;
    });
  };

  // 1. Filter by search query + custom dropdown filters
  const filteredData = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return data.filter((row) => {
      // Custom select filters
      for (const filterCfg of filters) {
        const selected = activeFilters[filterCfg.key];
        if (selected && !filterCfg.predicate(row, selected)) {
          return false;
        }
      }

      if (!query) return true;

      // Search across custom column searchValue accessors + deep object properties
      const customColumnsText = columns
        .map((c) => (c.searchValue ? c.searchValue(row) : ""))
        .join(" ");
      const rawRowText = flattenValues(row);
      const combinedHaystack =
        `${customColumnsText} ${rawRowText}`.toLowerCase();

      return combinedHaystack.includes(query);
    });
  }, [data, searchQuery, activeFilters, filters, columns]);

  // 2. Sort filtered rows
  const sortedData = useMemo(() => {
    if (!sortConfig) return filteredData;
    const targetCol = columns.find((c) => c.key === sortConfig.key);
    if (!targetCol?.sortValue) return filteredData;

    const accessor = targetCol.sortValue;
    const dir = sortConfig.direction === "asc" ? 1 : -1;

    return [...filteredData].sort((a, b) => {
      const valA = accessor(a);
      const valB = accessor(b);

      if (valA === valB) return 0;
      if (valA === null || valA === undefined) return 1;
      if (valB === null || valB === undefined) return -1;

      if (typeof valA === "number" && typeof valB === "number") {
        return (valA - valB) * dir;
      }
      if (typeof valA === "boolean" && typeof valB === "boolean") {
        return (Number(valA) - Number(valB)) * dir;
      }
      return (
        String(valA).localeCompare(String(valB), undefined, {
          numeric: true,
          sensitivity: "base",
        }) * dir
      );
    });
  }, [filteredData, sortConfig, columns]);

  // 3. Paginate
  const totalItems = sortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedData = useMemo(() => {
    const startIndex = (safePage - 1) * pageSize;
    return sortedData.slice(startIndex, startIndex + pageSize);
  }, [sortedData, safePage, pageSize]);

  const startRecord = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endRecord = Math.min(safePage * pageSize, totalItems);

  return (
    <div className="space-y-4">
      {/* Top Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilters((prev) => !prev)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            <SlidersHorizontal size={15} className="text-slate-500" />
            <span>{showFilters ? t("Hide filters") : t("Show filters")}</span>
          </button>

          {hasActiveConditions && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition cursor-pointer"
            >
              <RotateCcw size={14} />
              <span>{t("Reset filters")}</span>
            </button>
          )}
        </div>

        {toolbarActions && (
          <div className="flex items-center gap-2">{toolbarActions}</div>
        )}
      </div>

      {/* Collapsible Filter Panel */}
      {showFilters && (
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div
            className={
              filters.length > 0
                ? "md:col-span-5 relative"
                : "md:col-span-12 relative"
            }
          >
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
          </div>

          {filters.map((filterCfg) => (
            <div key={filterCfg.key} className="md:col-span-3">
              <select
                aria-label={filterCfg.label}
                value={activeFilters[filterCfg.key] || ""}
                onChange={(e) => {
                  setActiveFilters((prev) => ({
                    ...prev,
                    [filterCfg.key]: e.target.value,
                  }));
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 cursor-pointer"
              >
                <option value="">
                  {filterCfg.label}: {t("All")}
                </option>
                {filterCfg.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}

      {/* Table Wrapper */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full border-collapse text-left text-sm text-slate-700">
          <thead>
            <tr className="bg-slate-100/90 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-600">
              {columns.map((col) => {
                const isSorted = sortConfig?.key === col.key;
                const sortable = Boolean(col.sortValue);

                return (
                  <th
                    key={col.key}
                    onClick={() => sortable && handleSort(col)}
                    className={`py-3 px-3.5 select-none whitespace-nowrap ${
                      sortable
                        ? "cursor-pointer hover:bg-slate-200/70 transition"
                        : ""
                    } ${col.headerClassName || ""}`}
                  >
                    <div className="inline-flex items-center gap-1.5">
                      <span>{col.header}</span>
                      {sortable && (
                        <span className="text-slate-400">
                          {isSorted && sortConfig?.direction === "asc" ? (
                            <ArrowUp size={14} className="text-blue-600" />
                          ) : isSorted && sortConfig?.direction === "desc" ? (
                            <ArrowDown size={14} className="text-blue-600" />
                          ) : (
                            <ArrowUpDown size={13} />
                          )}
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx} className="even:bg-slate-50/90 animate-pulse">
                  {columns.map((col) => (
                    <td key={col.key} className="py-3.5 px-3.5">
                      <div className="h-4 bg-slate-200 rounded w-3/4" />
                    </td>
                  ))}
                </tr>
              ))
            ) : paginatedData.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="py-10 px-4 text-center text-sm text-slate-500"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              paginatedData.map((row, idx) => (
                <tr
                  key={rowKey(row)}
                  className="odd:bg-white even:bg-slate-100/75 hover:bg-blue-50/60 transition-colors"
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`py-2.5 px-3.5 align-middle ${col.className || ""}`}
                    >
                      {col.render(row, (safePage - 1) * pageSize + idx)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination & Rows-per-page Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1 text-xs text-slate-600">
        <div className="flex items-center gap-3">
          <span>
            {t("Shown")}{" "}
            <strong className="text-slate-900">
              {startRecord}–{endRecord}
            </strong>{" "}
            {t("from")} <strong className="text-slate-900">{totalItems}</strong>
          </span>

          <label className="inline-flex items-center gap-1.5">
            <span>{t("Lines per page:")}</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2 py-1 rounded-lg border border-slate-200 bg-white font-semibold text-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            aria-label={t("Previous page")}
          >
            <ChevronLeft size={16} />
          </button>

          <span className="px-2.5 font-semibold text-slate-800">
            {t("Page")} {safePage} {t("from")} {totalPages}
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            aria-label={t("Next page")}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
