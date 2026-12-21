"use client";

import { usePathname } from "next/navigation";
import { t, tf } from "@/i18n/i18n";
import { getLangFromPath } from "@/i18n/routeUtils";

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export default function Pagination({
  currentPage,
  totalPages,
  onPageChange,
}: PaginationProps) {
  const pathname = usePathname();
  const lang = getLangFromPath(pathname);

  if (totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  const getPageNumbers = () => {
    const visiblePages = 5;
    const halfVisible = Math.floor(visiblePages / 2);

    if (totalPages <= visiblePages) {
      return pages;
    }

    let start = Math.max(1, currentPage - halfVisible);
    let end = Math.min(totalPages, start + visiblePages - 1);

    if (end - start < visiblePages - 1) {
      start = Math.max(1, end - visiblePages + 1);
    }

    const result: (number | string)[] = [];

    if (start > 1) {
      result.push(1);
      if (start > 2) result.push("...");
    }

    for (let i = start; i <= end; i++) {
      result.push(i);
    }

    if (end < totalPages) {
      if (end < totalPages - 1) result.push("...");
      result.push(totalPages);
    }

    return result;
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 mt-8">
      {/* Previous Button with liquid glass */}
      <button
        type="button"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        aria-label={t(lang, "pagination.previous")}
        className="px-3 py-2 sm:px-5 sm:py-2.5 rounded-2xl liquid-glass text-sm sm:text-base text-rose-700 dark:text-rose-400 font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-rose-100/50 dark:hover:bg-rose-900/30 transition-all hover:scale-105 active:scale-95 flex items-center gap-1"
      >
        <svg
          className="w-4 h-4 shrink-0"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 19l-7-7 7-7"
          />
        </svg>
        <span className="hidden sm:inline">
          {t(lang, "pagination.previous")}
        </span>
      </button>

      {/* Page Numbers with liquid glass */}
      <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5">
        {getPageNumbers().map((page, index) => (
          <button
            type="button"
            key={index}
            onClick={() => typeof page === "number" && onPageChange(page)}
            disabled={typeof page !== "number"}
            aria-current={page === currentPage ? "page" : undefined}
            aria-label={
              typeof page === "number"
                ? tf(
                    lang,
                    page === currentPage
                      ? "pagination.currentPageLabel"
                      : "pagination.pageLabel",
                    { page },
                  )
                : undefined
            }
            className={`min-w-[34px] h-9 sm:min-w-[40px] sm:h-10 px-1.5 rounded-xl text-sm sm:text-base font-medium transition-all liquid-glass ${
              page === currentPage
                ? "!bg-gradient-to-br !from-rose-600 !to-rose-800 !text-white !border-rose-400 shadow-lg shadow-rose-700/40 ring-2 ring-rose-300 dark:!from-rose-400 dark:!to-rose-700 dark:ring-rose-300/70 scale-105 sm:scale-110"
                : typeof page === "number"
                  ? "text-rose-700 dark:text-rose-400 hover:bg-rose-100/50 dark:hover:bg-rose-900/30"
                  : "bg-transparent text-gray-400 cursor-default px-0.5 min-w-[24px]"
            }`}
          >
            {page}
          </button>
        ))}
      </div>

      {/* Next Button with liquid glass */}
      <button
        type="button"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        aria-label={t(lang, "pagination.next")}
        className="px-3 py-2 sm:px-5 sm:py-2.5 rounded-2xl liquid-glass text-sm sm:text-base text-rose-700 dark:text-rose-400 font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-rose-100/50 dark:hover:bg-rose-900/30 transition-all hover:scale-105 active:scale-95 flex items-center gap-1"
      >
        <span className="hidden sm:inline">{t(lang, "pagination.next")}</span>
        <svg
          className="w-4 h-4 shrink-0"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 5l7 7-7 7"
          />
        </svg>
      </button>
    </div>
  );
}
