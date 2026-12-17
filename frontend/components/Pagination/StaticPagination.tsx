"use client";

import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface StaticPaginationProps {
  totalPages: number;
  currentPage: number;
  onPageChange: (page: number) => void;
}

const MAX_VISIBLE_PAGES = 7;

export const StaticPagination = ({
  totalPages,
  currentPage,
  onPageChange,
}: StaticPaginationProps) => {
  const safeTotalPages = Number(totalPages) || 0;
  const safeCurrentPage = Math.min(
    Math.max(Number(currentPage) || 1, 1),
    safeTotalPages || 1,
  );

  if (safeTotalPages <= 1) return null;

  const hasHiddenPages = safeTotalPages > MAX_VISIBLE_PAGES;

  const getVisiblePages = (): (number | "...")[] => {
    if (!hasHiddenPages) {
      return Array.from({ length: safeTotalPages }, (_, i) => i + 1);
    }
    if (safeCurrentPage <= 3) {
      return [1, 2, 3, 4, "...", safeTotalPages];
    }
    if (safeCurrentPage >= safeTotalPages - 2) {
      return [
        1,
        "...",
        safeTotalPages - 3,
        safeTotalPages - 2,
        safeTotalPages - 1,
        safeTotalPages,
      ];
    }
    return [
      1,
      "...",
      safeCurrentPage - 1,
      safeCurrentPage,
      safeCurrentPage + 1,
      "...",
      safeTotalPages,
    ];
  };

  return (
    <nav
      aria-label="Pagination"
      className="mt-6 flex justify-center items-center"
    >
      <div className="inline-flex items-center gap-1 p-1.5 bg-white rounded-2xl border border-slate-200/90 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)]">
        {hasHiddenPages && (
          <motion.button
            type="button"
            whileTap={safeCurrentPage > 1 ? { scale: 0.92 } : undefined}
            disabled={safeCurrentPage <= 1}
            onClick={() => onPageChange(safeCurrentPage - 1)}
            aria-label="Previous page"
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
              safeCurrentPage <= 1
                ? "text-slate-300 cursor-not-allowed"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            }`}
          >
            <ChevronLeft size={18} />
          </motion.button>
        )}

        <div className="flex items-center gap-1 px-0.5">
          {getVisiblePages().map((page, index) => {
            if (page === "...") {
              return (
                <span
                  key={`ellipsis-${index}`}
                  className="w-8 h-9 flex items-center justify-center text-xs font-bold text-slate-400 select-none"
                >
                  ...
                </span>
              );
            }

            const isActive = safeCurrentPage === page;

            return (
              <motion.button
                key={page}
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => onPageChange(page)}
                aria-current={isActive ? "page" : undefined}
                className={`relative w-9 h-9 rounded-xl text-sm tabular-nums transition-all cursor-pointer ${
                  isActive
                    ? "bg-slate-900 text-white font-extrabold shadow-md shadow-slate-900/20 ring-2 ring-slate-300"
                    : "text-slate-600 font-semibold hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                {page}
              </motion.button>
            );
          })}
        </div>

        {hasHiddenPages && (
          <motion.button
            type="button"
            whileTap={
              safeCurrentPage < safeTotalPages ? { scale: 0.92 } : undefined
            }
            disabled={safeCurrentPage >= safeTotalPages}
            onClick={() => onPageChange(safeCurrentPage + 1)}
            aria-label="Next page"
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
              safeCurrentPage >= safeTotalPages
                ? "text-slate-300 cursor-not-allowed"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            }`}
          >
            <ChevronRight size={18} />
          </motion.button>
        )}
      </div>
    </nav>
  );
};
