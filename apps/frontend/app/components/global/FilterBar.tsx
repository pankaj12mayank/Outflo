"use client";

import { motion } from "framer-motion";
import { Search, X } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { Select, SelectOption } from "@/app/components/ui/select";

export interface FilterPill {
  value: string;
  label: string;
  count?: number;
}

interface FilterBarProps {
  searchValue: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder?: string;
  pills?: FilterPill[];
  activePill?: string;
  onPillChange?: (val: string) => void;
  pillLayoutId?: string;
  selectFilter?: {
    value: string;
    onChange: (val: string) => void;
    options: SelectOption[];
    placeholder?: string;
  };
  rightSlot?: React.ReactNode;
  className?: string;
}

/** Global FilterBar combining search, animated pill filters, and Radix Select dropdowns. */
export function FilterBar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search...",
  pills,
  activePill,
  onPillChange,
  pillLayoutId = "filter-pill-active",
  selectFilter,
  rightSlot,
  className,
}: FilterBarProps) {
  return (
    <div
      className={cn(
        "flex flex-col lg:flex-row lg:items-center gap-3 p-3 rounded-2xl border border-white/10 bg-[#0b0d15]/80 backdrop-blur-xl",
        className
      )}
    >
      <div className="relative flex-1 min-w-[220px]">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="w-full h-10 pl-10 pr-9 rounded-xl bg-[#060810] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500/60 focus:ring-2 focus:ring-violet-500/25 transition-all"
        />
        {searchValue && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {pills && pills.length > 0 && onPillChange && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {pills.map((pill) => {
            const active = activePill === pill.value;
            return (
              <button
                key={pill.value}
                type="button"
                onClick={() => onPillChange(pill.value)}
                className={cn(
                  "relative px-3.5 py-2 rounded-xl text-xs font-semibold capitalize whitespace-nowrap transition-colors",
                  active ? "text-white" : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
                )}
              >
                {active && (
                  <motion.span
                    layoutId={pillLayoutId}
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#6d28d9]/80 to-[#7c3aed]/80 border border-violet-400/35 shadow-[0_4px_16px_rgba(109,40,217,0.35)]"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  {pill.label}
                  {pill.count !== undefined && (
                    <span className="font-mono text-[10px] opacity-80">({pill.count})</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {selectFilter && (
        <div className="w-full sm:w-48 shrink-0">
          <Select
            value={selectFilter.value}
            onValueChange={selectFilter.onChange}
            options={selectFilter.options}
            placeholder={selectFilter.placeholder || "Filter"}
            className="h-10"
          />
        </div>
      )}

      {rightSlot && <div className="flex items-center gap-2 shrink-0">{rightSlot}</div>}
    </div>
  );
}
