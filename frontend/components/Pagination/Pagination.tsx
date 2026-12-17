"use client";

import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PaginationProps } from "@/helper/types/pagination";
import { useRouter, useSearchParams } from "next/navigation";

const MAX_VISIBLE_PAGES = 7;

export const Pagination = ({ totalPages, currentPage }: PaginationProps) => {
  const router = useRouter();
  const searchParams = useSearchParams();

  const safeTotalPages = Number(totalPages) || 0;
  const safeCurrentPage = Math.min(
    Math.max(Number(currentPage) || 1, 1),
    safeTotalPages || 1,
  );

  if (safeTotalPages <= 1) return null;

  const hasHiddenPages = safeTotalPages > MAX_VISIBLE_PAGES;

  const createPageURL = (pageNumber: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(pageNumber));
    return `?${params.toString()}`;
  };

  const handlePageChange = (page: number) => {
    if (page === safeCurrentPage || page < 1 || page > safeTotalPages) return;
    router.push(createPageURL(page));
  };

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
      className="mt-12 flex justify-center items-center"
    >
      <div className="inline-flex items-center gap-1 p-1.5 bg-white rounded-2xl border border-slate-200/90 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)]">
        {hasHiddenPages && (
          <motion.button
            type="button"
            whileTap={safeCurrentPage > 1 ? { scale: 0.92 } : undefined}
            disabled={safeCurrentPage <= 1}
            onClick={() => handlePageChange(safeCurrentPage - 1)}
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
                onClick={() => handlePageChange(page)}
                aria-current={isActive ? "page" : undefined}
                className={`relative w-9 h-9 rounded-xl text-sm tabular-nums transition-all cursor-pointer ${
                  isActive
                    ? "bg-blue-600 text-white font-extrabold shadow-md shadow-blue-600/30 ring-2 ring-blue-200"
                    : "text-slate-600 font-semibold hover:text-blue-600 hover:bg-blue-50/80"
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
            onClick={() => handlePageChange(safeCurrentPage + 1)}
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
