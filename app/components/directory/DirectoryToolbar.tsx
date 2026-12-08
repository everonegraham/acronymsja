"use client";

import React from "react";
import {
  ArrowUpDown,
  Bookmark,
  ChevronDown,
  Grid,
  List,
  Search,
  X,
} from "lucide-react";
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  type Category,
} from "../../lib/acronyms";

interface DirectoryToolbarProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  onSearchArrowDown: () => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  sortBy: string;
  onSortChange: (value: string) => void;
  viewMode: "grid" | "list";
  onViewModeChange: (mode: "grid" | "list") => void;
  activeCategories: Set<Category>;
  savedOnly: boolean;
  savedCount: number;
  onClearCategories: () => void;
  onToggleSavedOnly: () => void;
  onToggleCategory: (cat: Category) => void;
  totalCount: number;
  categoryCounts: Record<Category, number>;
  showCategoryHelp: boolean;
}

export default function DirectoryToolbar({
  searchTerm,
  onSearchChange,
  onSearchArrowDown,
  searchInputRef,
  sortBy,
  onSortChange,
  viewMode,
  onViewModeChange,
  activeCategories,
  savedOnly,
  savedCount,
  onClearCategories,
  onToggleSavedOnly,
  onToggleCategory,
  totalCount,
  categoryCounts,
  showCategoryHelp,
}: DirectoryToolbarProps) {
  return (
    <div
      className="surface-card rounded-2xl p-3.5 sm:p-5"
      id="control-dashboard"
    >
      <div className="flex flex-col gap-3 sm:gap-4">
        {/* Search Input and sorting settings */}
        <div className="flex flex-col md:flex-row gap-2.5 sm:gap-3.5 items-stretch md:items-center justify-between">
          {/* Sleek Search Frame */}
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-500 dark:text-slate-400">
              <Search aria-hidden="true" className="h-4.5 w-4.5" />
            </div>
            <input
              ref={searchInputRef}
              type="text"
              className="w-full min-h-[44px] pl-10 pr-12 py-2.5 sm:py-3 text-base sm:text-sm bg-[#fafbfa] hover:bg-white rounded-lg border border-slate-200/90 text-[#1a1a1a] placeholder:text-slate-500 focus:bg-white focus:ring-2 focus:ring-[#adc2d2]/35 focus:border-[#2a4d69] focus:outline-none dark:bg-[#0b1118] dark:hover:bg-[#0e151d] dark:border-white/12 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:bg-[#0e151d] dark:focus:border-[#81b29a] dark:focus:ring-[#81b29a]/25 transition-[background-color,border-color,box-shadow] duration-150"
              placeholder="Search acronyms"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  onSearchArrowDown();
                }
              }}
              id="acronym-search-input"
              aria-label="Search acronyms"
            />
            {searchTerm ? (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                className="absolute inset-y-0 right-0 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-r-lg px-3 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-[color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                id="clear-search-btn"
                aria-label="Clear search"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute inset-y-0 right-3 my-auto hidden h-5 items-center rounded border border-slate-200/90 bg-white px-1.5 font-mono text-[11px] font-semibold text-slate-500 dark:bg-[#15202b] dark:border-white/12 dark:text-slate-400 sm:flex">
                /
              </kbd>
            )}
          </div>

          {/* Layout controls & Sorting dropdown */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {/* Sort Order */}
            <div className="relative flex items-center flex-1 min-w-0 md:flex-none text-sm font-semibold text-slate-700 bg-[#fafbfa] hover:bg-white border border-slate-200/90 rounded-lg transition-[background-color,border-color,box-shadow] duration-150 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2a4d69]/25 focus-within:border-[#2a4d69] dark:bg-[#0b1118] dark:border-white/12 dark:text-slate-100 dark:hover:bg-[#1b2937] dark:focus-within:bg-[#0e151d] dark:focus-within:border-[#81b29a] dark:focus-within:ring-[#81b29a]/25">
              <div className="pointer-events-none absolute inset-y-0 left-0 pl-3 flex items-center">
                <ArrowUpDown
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400"
                />
              </div>
              <select
                className="w-full min-h-[44px] sm:min-h-[42px] select-clean appearance-none bg-transparent dark:text-slate-100 border-0 outline-none py-2 pl-8.5 pr-8 focus:outline-none font-bold cursor-pointer m-0 leading-tight text-base sm:text-sm"
                style={{
                  WebkitAppearance: "none",
                  appearance: "none",
                  backgroundImage: "none",
                }}
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value)}
                id="sort-option-select"
                aria-label="Sort acronyms"
              >
                <option
                  value="acronym-asc"
                  className="font-medium dark:bg-[#15202b] dark:text-slate-100"
                >
                  Sort: A to Z
                </option>
                <option
                  value="acronym-desc"
                  className="font-medium dark:bg-[#15202b] dark:text-slate-100"
                >
                  Sort: Z to A
                </option>
                <option
                  value="est-desc"
                  className="font-medium dark:bg-[#15202b] dark:text-slate-100"
                >
                  Sort: Newest
                </option>
                <option
                  value="est-asc"
                  className="font-medium dark:bg-[#15202b] dark:text-slate-100"
                >
                  Sort: Oldest
                </option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 pr-2.5 flex items-center">
                <ChevronDown
                  aria-hidden="true"
                  className="h-4 w-4 text-slate-500 dark:text-slate-400"
                />
              </div>
            </div>

            {/* Grid/List Toggle */}
            <div className="flex bg-[#f5f5f5] dark:bg-[#0b1118] rounded-[10px] p-0.5 sm:p-1 shrink-0 border border-slate-200/75 dark:border-white/10">
              <button
                type="button"
                onClick={() => onViewModeChange("grid")}
                className={`min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center p-2 rounded-md transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 ${
                  viewMode === "grid"
                    ? "bg-white text-slate-800 shadow-2xs dark:bg-[#1d2c3b] dark:text-slate-100"
                    : "text-slate-600 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
                id="grid-layout-btn"
                title="Grid View"
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
              >
                <Grid aria-hidden="true" className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange("list")}
                className={`min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center p-2 rounded-md transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 ${
                  viewMode === "list"
                    ? "bg-white text-slate-800 shadow-2xs dark:bg-[#1d2c3b] dark:text-slate-100"
                    : "text-slate-600 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
                id="list-layout-btn"
                title="List View"
                aria-label="List view"
                aria-pressed={viewMode === "list"}
              >
                <List aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Category filter chips */}
        <div className="border-t border-slate-100 dark:border-white/10 pt-3 sm:pt-3.5">
          <div className="relative">
            <div
              className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar sm:flex-wrap pr-6 sm:pr-0 py-0.5 px-0.5 -mx-0.5"
              id="category-filter-row"
            >
              <span className="shrink-0 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider font-mono mr-0.5">
                Filter
              </span>
              <button
                type="button"
                onClick={onClearCategories}
                className={`shrink-0 min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-0 inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 sm:py-1.5 text-xs font-bold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.96] ring-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 ${
                  activeCategories.size === 0 && !savedOnly
                    ? "bg-[#2a4d69] text-white ring-[#2a4d69] dark:bg-[#81b29a] dark:text-[#0e151d] dark:ring-[#81b29a]"
                    : "bg-white text-slate-600 ring-slate-200 hover:ring-[#adc2d2] hover:text-slate-800 dark:bg-[#0b1118] dark:text-slate-300 dark:ring-white/12 dark:hover:ring-[#81b29a]/40 dark:hover:bg-[#1d2c3b] dark:hover:text-slate-100"
                }`}
                id="category-chip-all"
                aria-pressed={activeCategories.size === 0 && !savedOnly}
              >
                All
                <span className="text-[11px] font-mono tabular-nums opacity-80">
                  {totalCount}
                </span>
              </button>
              <button
                type="button"
                onClick={onToggleSavedOnly}
                className={`shrink-0 min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-0 inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 sm:py-1.5 text-xs font-bold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.96] ring-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 ${
                  savedOnly
                    ? "bg-amber-50 text-amber-800 ring-amber-600/30 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-400/35"
                    : "bg-white text-slate-600 ring-slate-200 hover:ring-[#adc2d2] hover:text-slate-800 dark:bg-[#0b1118] dark:text-slate-300 dark:ring-white/12 dark:hover:ring-[#81b29a]/40 dark:hover:bg-[#1d2c3b] dark:hover:text-slate-100"
                }`}
                id="category-chip-saved"
                aria-pressed={savedOnly}
              >
                <Bookmark
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 shrink-0 ${savedOnly ? "fill-current" : ""}`}
                />
                Saved
                {savedCount > 0 && (
                  <span className="text-[11px] font-mono tabular-nums opacity-85">
                    {savedCount}
                  </span>
                )}
              </button>
              {CATEGORY_ORDER.map((cat) => {
                const active = activeCategories.has(cat);
                return (
                  <button
                    type="button"
                    key={cat}
                    onClick={() => onToggleCategory(cat)}
                    className={`shrink-0 min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-0 inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 sm:py-1.5 text-xs font-bold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.96] ring-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 ${
                      active
                        ? CATEGORY_META[cat].badge
                        : "bg-white text-slate-600 ring-slate-200 hover:ring-[#adc2d2] hover:text-slate-800 dark:bg-[#0b1118] dark:text-slate-300 dark:ring-white/12 dark:hover:ring-[#81b29a]/40 dark:hover:bg-[#1d2c3b] dark:hover:text-slate-100"
                    }`}
                    id={`category-chip-${cat}`}
                    aria-pressed={active}
                  >
                    {CATEGORY_META[cat].label}
                    <span className="text-[11px] font-mono tabular-nums opacity-80">
                      {categoryCounts[cat]}
                    </span>
                  </button>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-white dark:from-[#15202b] to-transparent sm:hidden"
            />
          </div>
        </div>

        {/* Plain-language meaning of each category */}
        {showCategoryHelp && (
          <dl
            id="category-help"
            className="rounded-xl bg-[#f6f7f5] border border-slate-200/75 px-3.5 py-3 text-xs sm:text-sm text-slate-600 dark:bg-[#0b1118] dark:border-white/10 dark:text-slate-300 space-y-1.5 leading-relaxed"
          >
            {CATEGORY_ORDER.map((cat) => (
              <div key={cat}>
                <dt className="inline font-bold text-slate-700 dark:text-slate-100">
                  {CATEGORY_META[cat].label}:{" "}
                </dt>
                <dd className="inline">{CATEGORY_META[cat].about}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}
