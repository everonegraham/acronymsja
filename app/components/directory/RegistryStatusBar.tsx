"use client";

import { Info } from "lucide-react";

interface RegistryStatusBarProps {
  count: number;
  hasActiveFilter: boolean;
  showClearButton: boolean;
  showCategoryHelp: boolean;
  onToggleCategoryHelp: () => void;
  onClearFilters: () => void;
}

export default function RegistryStatusBar({
  count,
  hasActiveFilter,
  showClearButton,
  showCategoryHelp,
  onToggleCategoryHelp,
  onClearFilters,
}: RegistryStatusBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-slate-200/80 dark:border-white/10 pb-2.5 sm:pb-3">
      <p
        className="text-sm text-slate-600 dark:text-slate-400"
        aria-live="polite"
      >
        {hasActiveFilter ? "Showing " : ""}
        <strong className="text-slate-800 dark:text-slate-100 tabular-nums">
          {count}
        </strong>
        {hasActiveFilter ? " matching" : ""}
        {count === 1 ? " acronym" : " acronyms"}
      </p>

      <div className="flex items-center gap-1.5 sm:gap-2 -mr-2">
        <button
          type="button"
          onClick={onToggleCategoryHelp}
          aria-expanded={showCategoryHelp}
          aria-controls="category-help"
          id="category-help-btn"
          className={`min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 rounded-md pl-2.5 pr-2.5 py-2 sm:pl-2 sm:py-1 text-xs font-bold transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 ${
            showCategoryHelp
              ? "bg-[#f0f4f8] text-[#2a4d69] dark:bg-white/10 dark:text-[#8ab8dc] dark:hover:text-[#b2d3ec]"
              : "text-slate-600 hover:bg-[#f0f4f8] hover:text-[#2a4d69] dark:text-[#8ab8dc] dark:hover:bg-white/8 dark:hover:text-[#b2d3ec]"
          }`}
        >
          <Info aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          Category guide
        </button>

        {showClearButton && (
          <button
            type="button"
            onClick={onClearFilters}
            className="min-h-[44px] sm:min-h-[36px] inline-flex items-center rounded-md px-2.5 py-2 sm:py-1 text-xs sm:text-sm font-bold text-[#2a4d69] hover:text-[#1d354b] hover:bg-[#f0f4f8] dark:text-[#8ab8dc] dark:hover:text-[#b2d3ec] dark:hover:bg-white/8 transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
            id="clear-all-filters-btn"
          >
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}
