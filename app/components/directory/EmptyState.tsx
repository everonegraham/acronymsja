"use client";

import { AlertCircle, Bookmark } from "lucide-react";
import type { Acronym } from "../../lib/acronyms";
import { proposeUrlFor } from "../../lib/search";
import { siteConfig } from "../../lib/site";

interface EmptyStateProps {
  searchTerm: string;
  hasCategoryFilter: boolean;
  savedOnly: boolean;
  savedCount: number;
  suggestions: Acronym[];
  onSelectSuggestion: (item: Acronym) => void;
  onResetFilters: () => void;
}

export default function EmptyState({
  searchTerm,
  hasCategoryFilter,
  savedOnly,
  savedCount,
  suggestions,
  onSelectSuggestion,
  onResetFilters,
}: EmptyStateProps) {
  const isSavedEmpty = savedOnly && savedCount === 0 && !searchTerm.trim();

  if (isSavedEmpty) {
    return (
      <div
        className="rounded-2xl border border-dashed border-[#adc2d2] bg-white dark:border-white/15 dark:bg-[#15202b] px-6 py-10 sm:p-12 text-center"
        id="empty-state-view"
      >
        <Bookmark
          aria-hidden="true"
          className="mx-auto h-12 w-12 text-amber-500/80 dark:text-amber-400/80"
        />
        <h3 className="mt-4 text-base font-bold text-slate-800 dark:text-slate-100 text-balance">
          No saved acronyms yet
        </h3>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto text-pretty">
          Tap the bookmark icon on any acronym card or detail popup to save it
          here for quick reference and custom Quiz or Guess practice.
        </p>
        <div className="mt-5 flex items-center justify-center">
          <button
            type="button"
            onClick={onResetFilters}
            className="min-h-[44px] sm:min-h-[40px] inline-flex items-center rounded-lg bg-[#2a4d69] px-4 py-2 text-sm font-bold text-white hover:bg-[#1d354b] dark:bg-[#2a4d69] dark:hover:bg-[#355f80] transition-[background-color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-[#81b29a]/60 dark:focus-visible:ring-offset-[#15202b]"
            id="reset-empty-filters-btn"
          >
            Browse All Acronyms
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="rounded-2xl border border-dashed border-[#adc2d2] bg-white dark:border-white/15 dark:bg-[#15202b] px-6 py-10 sm:p-12 text-center"
      id="empty-state-view"
    >
      <AlertCircle
        aria-hidden="true"
        className="mx-auto h-12 w-12 text-slate-500 dark:text-slate-400"
      />
      <h3 className="mt-4 text-base font-bold text-slate-800 dark:text-slate-100 text-balance">
        {searchTerm.trim() ? (
          <>
            No {savedOnly ? "saved " : ""}results for &ldquo;{searchTerm.trim()}
            &rdquo;
          </>
        ) : savedOnly ? (
          "No Matching Saved Acronyms"
        ) : (
          "No Acronyms Found"
        )}
      </h3>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto text-pretty">
        {savedOnly
          ? "None of your saved acronyms match the active search or category filter. Clear filters to view the full directory."
          : "Try a different keyword, or clear the search to browse the full list. If an acronym is missing, you can propose it for the directory."}
      </p>
      {suggestions.length > 0 && (
        <div
          id="did-you-mean-suggestions"
          className="mt-6 mx-auto max-w-2xl border-t border-slate-100 dark:border-white/10 pt-5"
        >
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider font-mono">
            Did you mean?
          </p>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
            {suggestions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSuggestion(item)}
                className="min-h-[44px] sm:min-h-[38px] max-w-full inline-flex items-center gap-2 rounded-lg border border-[#adc2d2] bg-[#fcfdfd] px-3 py-1.5 text-left text-sm transition-[background-color,border-color,transform] duration-150 hover:border-[#2a4d69]/60 hover:bg-[#f0f4f8] dark:border-white/12 dark:bg-[#0b1118] dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
              >
                <strong className="font-display font-black tracking-tight text-[#2a4d69] dark:text-slate-100 shrink-0">
                  {item.acronym}
                </strong>
                <span className="min-w-0 truncate text-xs text-slate-600 dark:text-slate-300 max-w-[200px] sm:max-w-[260px]">
                  {item.fullName}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="mt-5 flex flex-col sm:flex-row items-center justify-center gap-3">
        {!hasCategoryFilter && !savedOnly && (
          <a
            href={proposeUrlFor(
              searchTerm,
              siteConfig.proposeUrl,
              siteConfig.proposeAcronymField,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] sm:min-h-[40px] inline-flex items-center rounded-lg bg-[#2a4d69] px-4 py-2 text-sm font-bold text-white hover:bg-[#1d354b] dark:bg-[#2a4d69] dark:hover:bg-[#355f80] transition-[background-color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-[#81b29a]/60 dark:focus-visible:ring-offset-[#15202b]"
            id="empty-state-propose-link"
          >
            Propose this acronym
          </a>
        )}
        <button
          type="button"
          onClick={onResetFilters}
          className="min-h-[44px] sm:min-h-[40px] inline-flex items-center rounded-lg border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:border-[#adc2d2] hover:bg-slate-50 dark:border-white/12 dark:bg-[#0b1118] dark:text-slate-200 dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] dark:hover:text-white transition-[background-color,border-color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
          id="reset-empty-filters-btn"
        >
          Show All Acronyms
        </button>
      </div>
    </div>
  );
}
