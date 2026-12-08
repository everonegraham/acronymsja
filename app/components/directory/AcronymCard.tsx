"use client";

import React from "react";
import { Bookmark, ChevronRight, Clock } from "lucide-react";
import { CATEGORY_META, type Acronym } from "../../lib/acronyms";
import {
  buildShareUrl,
  CopyStateIcon,
  firstMatchingAlias,
  highlightMatch,
} from "./shared";

interface AcronymCardProps {
  item: Acronym;
  index: number;
  viewMode: "grid" | "list";
  searchTerm: string;
  isSelected: boolean;
  isCopied: boolean;
  isSaved: boolean;
  onSelect: (id: string) => void;
  onKeyDown: (e: React.KeyboardEvent, idx: number) => void;
  onCopyText: (
    id: string,
    text: string,
    e: React.MouseEvent,
    toastMsg?: string,
    errorMsg?: string,
  ) => void;
  onToggleSaved: (item: Acronym, e: React.MouseEvent) => void;
}

export default function AcronymCard({
  item,
  index,
  viewMode,
  searchTerm,
  isSelected,
  isCopied,
  isSaved,
  onSelect,
  onKeyDown,
  onCopyText,
  onToggleSaved,
}: AcronymCardProps) {
  const matchedAlias = firstMatchingAlias(item.aliases, searchTerm);
  const saveButtonClass = `min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center rounded-lg p-2 transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 ${
    isSaved
      ? "text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-400/12"
      : "text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-white/8 dark:hover:text-[#8ab8dc]"
  }`;

  if (viewMode === "list") {
    return (
      <div
        className={`group relative scroll-mt-20 flex items-center justify-between gap-2.5 sm:gap-4 px-4 py-3 surface-card surface-card-interactive rounded-2xl cursor-pointer has-[[data-card-index]:focus-visible]:ring-2 has-[[data-card-index]:focus-visible]:ring-[#2a4d69]/40 dark:has-[[data-card-index]:focus-visible]:ring-[#81b29a]/50 ${
          isSelected
            ? "bg-[#f0f5f7] ring-2 ring-[#2a4d69]/30 dark:bg-[#1b2b3a] dark:ring-[#81b29a]/40"
            : ""
        }`}
        id={`acronym-card-${item.id}`}
      >
        <div className="min-w-0 flex-1 flex flex-col md:flex-row md:items-center gap-1.5 md:gap-4">
          <div className="flex items-center gap-2 md:w-36 lg:w-40 shrink-0">
            <button
              type="button"
              data-card-index={index}
              aria-label={`View details for ${item.acronym} — ${item.fullName}`}
              onClick={() => onSelect(item.id)}
              onKeyDown={(e) => onKeyDown(e, index)}
              className="text-lg sm:text-xl font-black font-display tracking-tight text-slate-900 dark:text-slate-100 text-left focus:outline-none after:absolute after:inset-0 after:rounded-2xl cursor-pointer"
            >
              {highlightMatch(item.acronym, searchTerm)}
            </button>
          </div>

          <div className="min-w-0 flex-1">
            <p
              className={`text-sm font-bold leading-snug text-pretty md:line-clamp-2 ${
                isSelected
                  ? "text-[#2a4d69] dark:text-[#8ab8dc]"
                  : "text-slate-700 dark:text-slate-200"
              }`}
            >
              {highlightMatch(item.fullName, searchTerm)}
            </p>
            {matchedAlias && (
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 truncate">
                Also known as:{" "}
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {highlightMatch(matchedAlias, searchTerm)}
                </span>
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap md:flex-nowrap shrink-0">
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 whitespace-nowrap ${CATEGORY_META[item.category].badge}`}
            >
              {CATEGORY_META[item.category].label}
            </span>
            {item.established && (
              <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 font-mono tabular-nums inline-flex items-center gap-0.5 whitespace-nowrap">
                <Clock aria-hidden="true" className="h-2.5 w-2.5" />
                {item.established}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0 -mr-1 sm:mr-0">
          <div className="relative z-10 flex items-center gap-0.5">
            <button
              type="button"
              onClick={(e) => onToggleSaved(item, e)}
              className={saveButtonClass}
              title={isSaved ? "Remove from saved" : "Save acronym"}
              aria-label={
                isSaved
                  ? `Remove ${item.acronym} from saved`
                  : `Save ${item.acronym}`
              }
              aria-pressed={isSaved}
              id={`save-btn-${item.id}`}
            >
              <Bookmark
                aria-hidden="true"
                className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`}
              />
            </button>
            <button
              type="button"
              onClick={(e) => {
                onCopyText(
                  item.id,
                  buildShareUrl(item.id),
                  e,
                  "Link copied to clipboard",
                );
              }}
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-white/8 dark:hover:text-[#8ab8dc] transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
              title="Copy link"
              aria-label={`Copy link to ${item.acronym}`}
              id={`copy-btn-${item.id}`}
            >
              <CopyStateIcon copied={isCopied} size="h-4 w-4" />
            </button>
          </div>
          <ChevronRight
            aria-hidden="true"
            className="h-4 w-4 text-slate-400 group-hover:text-[#2a4d69] dark:text-slate-400 dark:group-hover:text-[#8ab8dc] group-hover:translate-x-0.5 transition-[color,transform] duration-150"
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`group relative scroll-mt-20 flex flex-col justify-between p-4 sm:p-5 surface-card surface-card-interactive rounded-2xl cursor-pointer has-[[data-card-index]:focus-visible]:ring-2 has-[[data-card-index]:focus-visible]:ring-[#2a4d69]/40 dark:has-[[data-card-index]:focus-visible]:ring-[#81b29a]/50 ${
        isSelected
          ? "bg-[#f0f5f7] ring-2 ring-[#2a4d69]/30 dark:bg-[#1b2b3a] dark:ring-[#81b29a]/40"
          : ""
      }`}
      id={`acronym-card-${item.id}`}
    >
      <div className="w-full">
        {/* Header: Acronym, Bookmark, and Copy button */}
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          <div className="min-w-0 flex items-center gap-2 flex-wrap">
            <button
              type="button"
              data-card-index={index}
              aria-label={`View details for ${item.acronym} — ${item.fullName}`}
              onClick={() => onSelect(item.id)}
              onKeyDown={(e) => onKeyDown(e, index)}
              className="text-2xl font-black font-display tracking-tight text-slate-900 dark:text-slate-100 text-left focus:outline-none after:absolute after:inset-0 after:rounded-2xl cursor-pointer"
            >
              {highlightMatch(item.acronym, searchTerm)}
            </button>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${CATEGORY_META[item.category].badge}`}
            >
              {CATEGORY_META[item.category].label}
            </span>
            {item.established && (
              <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 font-mono tabular-nums inline-flex items-center gap-0.5">
                <Clock aria-hidden="true" className="h-2.5 w-2.5" />
                {item.established}
              </span>
            )}
          </div>

          <div className="relative z-10 flex items-center gap-0.5 sm:gap-1 -mt-1.5 -mr-1.5 sm:-mt-1 sm:-mr-1 shrink-0">
            <button
              type="button"
              onClick={(e) => onToggleSaved(item, e)}
              className={saveButtonClass}
              title={isSaved ? "Remove from saved" : "Save acronym"}
              aria-label={
                isSaved
                  ? `Remove ${item.acronym} from saved`
                  : `Save ${item.acronym}`
              }
              aria-pressed={isSaved}
              id={`save-btn-${item.id}`}
            >
              <Bookmark
                aria-hidden="true"
                className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`}
              />
            </button>
            <button
              type="button"
              onClick={(e) => {
                onCopyText(
                  item.id,
                  buildShareUrl(item.id),
                  e,
                  "Link copied to clipboard",
                );
              }}
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-white/8 dark:hover:text-[#8ab8dc] transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
              title="Copy link"
              aria-label={`Copy link to ${item.acronym}`}
              id={`copy-btn-${item.id}`}
            >
              <CopyStateIcon copied={isCopied} size="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Agency Subtitle */}
        <p
          className={`mt-2 text-sm font-bold text-pretty ${
            isSelected
              ? "text-[#2a4d69] dark:text-[#8ab8dc]"
              : "text-slate-700 dark:text-slate-200"
          }`}
        >
          {highlightMatch(item.fullName, searchTerm)}
        </p>

        {matchedAlias && (
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 truncate">
            Also known as:{" "}
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {highlightMatch(matchedAlias, searchTerm)}
            </span>
          </p>
        )}

        {/* Short Description */}
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed text-pretty">
          {highlightMatch(item.description, searchTerm)}
        </p>
      </div>

      {/* Card Bottom Indicator decoration */}
      <div className="mt-4 sm:mt-5 flex items-center justify-end pt-3 border-t border-slate-100/80 dark:border-white/8">
        <span className="text-xs font-bold text-[#2a4d69] dark:text-[#8ab8dc] inline-flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform duration-150">
          Details
          <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
        </span>
      </div>
    </div>
  );
}
