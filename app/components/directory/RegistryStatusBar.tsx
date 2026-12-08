"use client";

import Link from "next/link";
import { Bookmark, Gamepad2, Info, Trash2 } from "lucide-react";

interface RegistryStatusBarProps {
  count: number;
  hasActiveFilter: boolean;
  showClearButton: boolean;
  showCategoryHelp: boolean;
  savedOnly: boolean;
  savedCount: number;
  playableSavedCount: number;
  onToggleCategoryHelp: () => void;
  onClearFilters: () => void;
  onClearSaved: () => void;
}

export default function RegistryStatusBar({
  count,
  hasActiveFilter,
  showClearButton,
  showCategoryHelp,
  savedOnly,
  savedCount,
  playableSavedCount,
  onToggleCategoryHelp,
  onClearFilters,
  onClearSaved,
}: RegistryStatusBarProps) {
  return (
    <div className="flex flex-col gap-3">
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
          {savedOnly ? " saved" : ""}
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

      {savedOnly && savedCount > 0 && (
        <div
          id="saved-actions-bar"
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 rounded-xl border border-amber-200/80 bg-amber-50/50 dark:border-amber-400/20 dark:bg-amber-950/20 px-3.5 py-2.5 sm:px-4 sm:py-3"
        >
          <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 min-w-0">
            <Bookmark
              aria-hidden="true"
              className="h-4 w-4 text-amber-600 dark:text-amber-400 fill-current shrink-0"
            />
            {playableSavedCount > 0 ? (
              <span className="font-medium text-pretty">
                <strong className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {playableSavedCount}
                </strong>{" "}
                saved {playableSavedCount === 1 ? "acronym" : "acronyms"} ready
                for game practice
              </span>
            ) : (
              <span className="font-medium text-pretty">
                Satire entries are excluded from games. Save a real acronym to
                practise.
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {playableSavedCount > 0 && (
              <>
                <Link
                  href="/games/quiz?saved=1"
                  id="practice-saved-quiz-link"
                  className="min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2a4d69] px-3 py-2 sm:py-1.5 text-xs font-bold text-white hover:bg-[#1d354b] dark:bg-[#2a4d69] dark:hover:bg-[#355f80] transition-[background-color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-[#81b29a]/60 dark:focus-visible:ring-offset-[#0e151d]"
                >
                  <Gamepad2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  Practice saved in Quiz
                </Link>
                <Link
                  href="/games/guess?saved=1"
                  id="practice-saved-guess-link"
                  className="min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 py-2 sm:py-1.5 text-xs font-bold text-slate-700 hover:border-[#adc2d2] hover:bg-slate-50 hover:text-[#2a4d69] dark:border-white/12 dark:bg-[#0b1118] dark:text-slate-200 dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] dark:hover:text-white transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                >
                  Practice saved in Guess
                </Link>
              </>
            )}
            <button
              type="button"
              id="clear-saved-btn"
              onClick={onClearSaved}
              className="min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 py-2 sm:py-1.5 text-xs font-bold text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-white/12 dark:bg-[#0b1118] dark:text-slate-300 dark:hover:border-red-400/30 dark:hover:bg-red-950/35 dark:hover:text-red-300 transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
            >
              <Trash2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              Clear saved
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
