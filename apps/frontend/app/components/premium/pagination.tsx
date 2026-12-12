"use client";

import { motion } from "framer-motion";
import { cn } from "@/app/lib/utils";
import { ChevronLeft, ChevronRight, MoreHorizontal, ChevronsLeft, ChevronsRight } from "lucide-react";
import { Select } from "@/app/components/ui/select";

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  totalItems?: number;
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  siblings?: number;
  boundaries?: number;
  showFirstLast?: boolean;
  showPrevNext?: boolean;
  className?: string;
}

function buildRange(start: number, end: number): number[] {
  if (end < start) return [];
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

function computePages(
  currentPage: number,
  totalPages: number,
  siblingsCount: number,
  boundariesCount: number
): number[] {
  const totalNumbers = siblingsCount * 2 + 3 + boundariesCount * 2;
  if (totalNumbers >= totalPages) {
    return buildRange(1, totalPages);
  }

  const leftSibling = Math.max(currentPage - siblingsCount, boundariesCount + 1);
  const rightSibling = Math.min(currentPage + siblingsCount, totalPages - boundariesCount);

  const showLeftDots = leftSibling > boundariesCount + 2;
  const showRightDots = rightSibling < totalPages - boundariesCount - 1;

  if (!showLeftDots && showRightDots) {
    const leftCount = 3 + 2 * siblingsCount + boundariesCount - 1;
    return [...buildRange(1, leftCount), -1, ...buildRange(totalPages - boundariesCount + 1, totalPages)];
  }

  if (showLeftDots && !showRightDots) {
    const rightCount = 3 + 2 * siblingsCount + boundariesCount - 1;
    return [
      ...buildRange(1, boundariesCount),
      -1,
      ...buildRange(totalPages - rightCount + 1, totalPages),
    ];
  }

  return [
    ...buildRange(1, boundariesCount),
    -1,
    ...buildRange(leftSibling, rightSibling),
    -1,
    ...buildRange(totalPages - boundariesCount + 1, totalPages),
  ];
}

function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  totalItems,
  pageSize = 10,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
  siblings = 1,
  boundaries = 1,
  showFirstLast = true,
  showPrevNext = true,
  className,
}: PaginationProps) {
  if (totalPages <= 1 && !onPageSizeChange && totalItems === undefined) return null;

  const safeTotal = Math.max(1, totalPages);
  const paginationRange = computePages(currentPage, safeTotal, siblings, boundaries);
  const startIdx = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endIdx = totalItems !== undefined ? Math.min(totalItems, currentPage * pageSize) : currentPage * pageSize;

  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-white/10",
        className
      )}
    >
      <div className="flex items-center gap-3 text-xs text-slate-400 font-mono tabular-nums">
        {totalItems !== undefined && (
          <span>
            Showing <strong className="text-slate-200">{startIdx}</strong>–
            <strong className="text-slate-200">{endIdx}</strong> of{" "}
            <strong className="text-slate-200">{totalItems}</strong>
          </span>
        )}
        {onPageSizeChange && (
          <div className="flex items-center gap-2">
            <span>Rows:</span>
            <div className="w-20">
              <Select
                value={String(pageSize)}
                onValueChange={(v) => onPageSizeChange(Number(v))}
                options={pageSizeOptions.map((n) => ({ value: String(n), label: String(n) }))}
                className="h-8 text-xs rounded-lg"
                aria-label="Rows per page"
              />
            </div>
          </div>
        )}
      </div>

      {safeTotal > 1 && (
        <nav aria-label="pagination" className="flex items-center gap-1.5">
          {showFirstLast && (
            <PaginationButton
              onClick={() => onPageChange(1)}
              disabled={currentPage === 1}
              aria-label="Go to first page"
            >
              <ChevronsLeft className="w-4 h-4" />
            </PaginationButton>
          )}
          {showPrevNext && (
            <PaginationButton
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage === 1}
              aria-label="Go to previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </PaginationButton>
          )}

          <div className="flex items-center gap-1">
            {paginationRange.map((page, index) => {
              if (page === -1) {
                return (
                  <span key={`ellipsis-${index}`} className="px-2 py-1 text-slate-500">
                    <MoreHorizontal className="w-4 h-4" />
                  </span>
                );
              }
              const active = currentPage === page;
              return (
                <motion.button
                  key={page}
                  type="button"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => onPageChange(page)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "min-w-[36px] h-9 px-2.5 rounded-xl text-xs font-mono font-semibold transition-colors",
                    active
                      ? "bg-gradient-to-r from-[#6d28d9] to-[#7c3aed] text-white shadow-[0_6px_20px_rgba(109,40,217,0.45)]"
                      : "text-slate-400 hover:bg-white/[0.06] hover:text-white border border-transparent hover:border-white/10"
                  )}
                >
                  {page}
                </motion.button>
              );
            })}
          </div>

          {showPrevNext && (
            <PaginationButton
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage === safeTotal}
              aria-label="Go to next page"
            >
              <ChevronRight className="w-4 h-4" />
            </PaginationButton>
          )}
          {showFirstLast && (
            <PaginationButton
              onClick={() => onPageChange(safeTotal)}
              disabled={currentPage === safeTotal}
              aria-label="Go to last page"
            >
              <ChevronsRight className="w-4 h-4" />
            </PaginationButton>
          )}
        </nav>
      )}
    </div>
  );
}

function PaginationButton({
  children,
  onClick,
  disabled,
  className,
  "aria-label": ariaLabel,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <motion.button
      type="button"
      whileHover={disabled ? undefined : { scale: 1.06 }}
      whileTap={disabled ? undefined : { scale: 0.94 }}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cn(
        "p-2 rounded-xl text-slate-400 hover:bg-white/[0.06] hover:text-white transition-colors",
        "disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent",
        className
      )}
    >
      {children}
    </motion.button>
  );
}

export { Pagination };
export type { PaginationProps };
