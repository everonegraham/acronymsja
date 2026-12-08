"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Calendar,
  ChevronRight,
  ExternalLink,
  ImageDown,
  Loader2,
  X,
} from "lucide-react";
import {
  CATEGORY_META,
  type Acronym,
  type Category,
} from "../../lib/acronyms";
import {
  shareOrDownloadAcronymCard,
  type ShareCardTheme,
} from "../../lib/share-card";
import { correctionUrlFor } from "../../lib/site";
import {
  buildShareUrl,
  CopyStateIcon,
  findMentionedAcronyms,
  highlightMatch,
} from "./shared";

const MODAL_FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface AcronymModalProps {
  acronym: Acronym;
  allAcronyms: Acronym[];
  searchTerm: string;
  copiedStates: Record<string, boolean>;
  isSaved: boolean;
  onClose: () => void;
  onCopyText: (
    id: string,
    text: string,
    e: React.MouseEvent,
    toastMsg?: string,
    errorMsg?: string,
  ) => void;
  onToggleSaved: (item: Acronym, e: React.MouseEvent) => void;
  onShowToast: (message: string, ok: boolean) => void;
  onSwitchEntry: (id: string) => void;
  onFilterByCategory: (cat: Category) => void;
}

export default function AcronymModal({
  acronym,
  allAcronyms,
  searchTerm,
  copiedStates,
  isSaved,
  onClose,
  onCopyText,
  onToggleSaved,
  onShowToast,
  onSwitchEntry,
  onFilterByCategory,
}: AcronymModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const [isSharingCard, setIsSharingCard] = useState(false);

  const mentionedAcronyms = useMemo(
    () => findMentionedAcronyms(acronym, allAcronyms),
    [acronym, allAcronyms],
  );

  // Popup behaviour: Escape closes, Tab stays inside, the page behind doesn't scroll,
  // and closing returns keyboard focus to wherever it was before opening.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const dialog = modalRef.current;
      const focusable = dialog?.querySelectorAll<HTMLElement>(
        MODAL_FOCUSABLE_SELECTOR,
      );
      if (!dialog || !focusable || focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (
        e.shiftKey &&
        (active === first || active === dialog || !dialog.contains(active))
      ) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !dialog.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    modalRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (
        previouslyFocused &&
        previouslyFocused !== document.body &&
        document.contains(previouslyFocused)
      ) {
        previouslyFocused.focus();
      }
    };
  }, [onClose]);

  const handleSwitchEntry = (id: string) => {
    onSwitchEntry(id);
    modalRef.current
      ?.querySelector<HTMLElement>("[data-modal-scroll]")
      ?.scrollTo({ top: 0 });
    modalRef.current?.focus();
  };

  const handleShareCard = async () => {
    if (isSharingCard) return;
    setIsSharingCard(true);
    try {
      const theme: ShareCardTheme = document.documentElement.classList.contains(
        "dark",
      )
        ? "dark"
        : "light";
      const outcome = await shareOrDownloadAcronymCard(acronym, theme);
      if (outcome === "shared") {
        onShowToast("Card shared", true);
      } else if (outcome === "downloaded") {
        onShowToast("Card saved as PNG", true);
      }
    } catch {
      onShowToast("Couldn't create share card", false);
    } finally {
      setIsSharingCard(false);
    }
  };

  const actionBtnClass =
    "min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 py-2 sm:py-1.5 text-xs font-bold text-slate-700 hover:border-[#adc2d2] hover:bg-slate-50 hover:text-[#2a4d69] dark:border-white/12 dark:bg-[#0b1118] dark:text-slate-200 dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] dark:hover:text-white transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-xs animate-fade-in"
      id="profile-detail-modal"
      onClick={() => onClose()}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        className="relative w-full max-w-xl bg-white dark:bg-[#15202b] rounded-2xl shadow-[var(--shadow-modal)] overflow-hidden flex flex-col animate-scale-up focus:outline-none"
        id="profile-modal-content"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Profile Content Body */}
        <div
          data-modal-scroll
          className="p-5 sm:p-6 md:p-8 flex flex-col gap-5 sm:gap-6 overflow-y-auto max-h-[80vh]"
        >
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3 sm:gap-4">
              <div className="min-w-0">
                <h2
                  id="profile-modal-title"
                  className="text-3xl sm:text-4xl [overflow-wrap:anywhere] font-black font-display tracking-tight text-[#1a1a1a] dark:text-slate-100"
                >
                  {acronym.acronym}
                </h2>
                <h3 className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-200 leading-relaxed font-sans text-balance">
                  {acronym.fullName}
                </h3>
                {acronym.aliases && acronym.aliases.length > 0 && (
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    <span className="text-slate-500 dark:text-slate-400">
                      Also known as:{" "}
                    </span>
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {acronym.aliases.map((alias, idx) => (
                        <React.Fragment key={alias}>
                          {idx > 0 && ", "}
                          {highlightMatch(alias, searchTerm)}
                        </React.Fragment>
                      ))}
                    </span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  id="modal-save-btn"
                  onClick={(e) => onToggleSaved(acronym, e)}
                  aria-pressed={isSaved}
                  aria-label={
                    isSaved
                      ? `Remove ${acronym.acronym} from saved`
                      : `Save ${acronym.acronym}`
                  }
                  title={isSaved ? "Remove from saved" : "Save acronym"}
                  className={`min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] sm:h-9 sm:w-9 inline-flex items-center justify-center rounded-lg border transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 ${
                    isSaved
                      ? "border-amber-300/90 bg-amber-50 text-amber-700 hover:bg-amber-100/80 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
                      : "border-slate-200/90 bg-white text-slate-600 hover:border-[#adc2d2] hover:bg-slate-50 hover:text-[#2a4d69] dark:border-white/12 dark:bg-[#0b1118] dark:text-slate-200 dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] dark:hover:text-white"
                  }`}
                >
                  <Bookmark
                    aria-hidden="true"
                    className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onClose()}
                  className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] sm:h-9 sm:w-9 inline-flex items-center justify-center rounded-lg border border-slate-200/90 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-white/12 dark:bg-[#0b1118] dark:text-slate-200 dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] dark:hover:text-white transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                  id="close-modal-x-btn"
                  aria-label="Close"
                >
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Share & Copy Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                id="modal-share-card-btn"
                onClick={handleShareCard}
                disabled={isSharingCard}
                aria-busy={isSharingCard}
                title="Share or save definition card as PNG"
                aria-label={`Share or save ${acronym.acronym} definition card as PNG`}
                className={`${actionBtnClass} disabled:opacity-60 disabled:cursor-wait`}
              >
                {isSharingCard ? (
                  <Loader2
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin shrink-0 text-[#2a4d69] dark:text-[#81b29a]"
                  />
                ) : (
                  <ImageDown
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-[#2a4d69] dark:text-[#81b29a]"
                  />
                )}
                <span>{isSharingCard ? "Creating card…" : "Share card"}</span>
              </button>

              <button
                type="button"
                id="modal-copy-text-btn"
                onClick={(e) => {
                  onCopyText(
                    `text-${acronym.id}`,
                    `${acronym.acronym} — ${acronym.fullName}`,
                    e,
                    "Copied full name to clipboard",
                    "Couldn't copy full name",
                  );
                }}
                className={actionBtnClass}
                title="Copy acronym and full name"
                aria-label={`Copy ${acronym.acronym} full name`}
              >
                <CopyStateIcon
                  copied={!!copiedStates[`text-${acronym.id}`]}
                  size="h-4 w-4"
                  icon="copy"
                />
                <span>Copy text</span>
              </button>

              <button
                type="button"
                id="modal-copy-link-btn"
                onClick={(e) => {
                  onCopyText(
                    `share-${acronym.id}`,
                    buildShareUrl(acronym.id),
                    e,
                    "Link copied to clipboard",
                  );
                }}
                className={actionBtnClass}
                title="Copy link"
                aria-label={`Copy link to ${acronym.acronym}`}
              >
                <CopyStateIcon
                  copied={!!copiedStates[`share-${acronym.id}`]}
                  size="h-4 w-4"
                />
                <span>Copy link</span>
              </button>
            </div>
          </div>

          <div className="border-y border-slate-100 dark:border-white/10 py-4 font-mono text-xs flex flex-wrap items-start gap-8">
            <div>
              <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Established
              </span>
              <span className="mt-1.5 inline-flex items-center gap-1 text-sm font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                <Calendar
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-[#2a4d69] dark:text-[#81b29a] shrink-0"
                />
                {acronym.established || "N/A"}
              </span>
            </div>
            <div>
              <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Category
              </span>
              <button
                type="button"
                onClick={() => onFilterByCategory(acronym.category)}
                title={`Filter directory by ${CATEGORY_META[acronym.category].label}`}
                className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 -my-1.5 sm:my-0 sm:mt-1 inline-flex items-center py-1.5 sm:py-0 rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-1 dark:focus-visible:ring-[#81b29a]/60 dark:focus-visible:ring-offset-[#15202b] group"
              >
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ring-1 transition-[opacity,transform] duration-150 group-hover:opacity-85 group-active:scale-[0.96] ${CATEGORY_META[acronym.category].badge}`}
                >
                  {CATEGORY_META[acronym.category].label}
                  <ChevronRight
                    aria-hidden="true"
                    className="h-3 w-3 opacity-75"
                  />
                </span>
              </button>
            </div>
          </div>

          {/* Description */}
          <div>
            <h4 className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider font-mono">
              Overview
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line text-pretty">
              {acronym.description}
            </p>
            {acronym.website && (
              <a
                href={acronym.website}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 sm:mt-3 min-h-[44px] sm:min-h-0 py-2 sm:py-0 inline-flex items-center gap-1.5 rounded-md text-sm font-bold text-[#2a4d69] hover:text-[#1d354b] dark:text-[#8ab8dc] dark:hover:text-[#b2d3ec] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                id="modal-website-link"
              >
                Official website
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {/* Mentioned Acronyms (Cross-References) */}
          {mentionedAcronyms.length > 0 && (
            <div
              className="border-t border-slate-100 dark:border-white/10 pt-5"
              id="modal-mentioned-section"
            >
              <h4 className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider font-mono">
                Mentioned in this entry
              </h4>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {mentionedAcronyms.map((refItem) => (
                  <button
                    key={refItem.id}
                    type="button"
                    onClick={() => handleSwitchEntry(refItem.id)}
                    className="group max-w-full inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-2 rounded-lg border border-slate-200/90 bg-[#fcfdfd] px-3 py-1.5 text-left transition-[background-color,border-color,transform] duration-150 hover:border-[#adc2d2] hover:bg-[#f0f4f8] dark:border-white/12 dark:bg-[#0b1118] dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                  >
                    <span className="font-display text-sm font-black tracking-tight text-[#2a4d69] dark:text-slate-100 shrink-0">
                      {refItem.acronym}
                    </span>
                    <span className="min-w-0 text-xs text-slate-600 dark:text-slate-300 line-clamp-1 max-w-[200px] sm:max-w-[260px]">
                      {refItem.fullName}
                    </span>
                    <ChevronRight
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-[#2a4d69] dark:text-slate-400 dark:group-hover:text-[#8ab8dc] group-hover:translate-x-0.5 transition-[color,transform] duration-150"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Bottom Actions Footer */}
        <div className="bg-[#f6f7f5] border-t border-slate-200/75 dark:bg-[#0e151d] dark:border-white/10 px-5 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-4 shrink-0">
          <a
            href={correctionUrlFor(acronym.acronym, acronym.fullName)}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] sm:min-h-0 inline-flex items-center py-2 sm:py-0 rounded text-sm sm:text-xs font-bold text-slate-600 hover:text-slate-800 dark:text-slate-300 dark:hover:text-white underline underline-offset-2 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
            id="modal-report-link"
          >
            Report a mistake
          </a>
          <button
            type="button"
            onClick={() => onClose()}
            className="min-h-[44px] min-w-[44px] sm:min-h-[38px] rounded-lg bg-[#2a4d69] px-6 py-2 text-sm sm:text-xs font-bold text-white hover:bg-[#1d354b] dark:bg-[#2a4d69] dark:hover:bg-[#355f80] transition-[background-color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-[#81b29a]/60 dark:focus-visible:ring-offset-[#0e151d]"
            id="modal-close-action-btn"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
