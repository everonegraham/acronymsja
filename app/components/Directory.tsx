"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { acronymsData as defaultAcronyms, CATEGORY_META, CATEGORY_ORDER, type Category } from "../lib/acronyms";
import { matchTier, missQueryToLog, proposeUrlFor, queryTokens } from "../lib/search";
import { correctionUrlFor, siteConfig } from "../lib/site";
import {
  ExternalLink,
  Search,
  Check,
  ArrowUpDown,
  Grid,
  List,
  Clock,
  ChevronRight,
  Calendar,
  X,
  AlertCircle,
  Link as LinkIcon,
  ChevronDown,
} from "lucide-react";

declare global {
  interface Window {
    // Set by the Umami script in layout.tsx. Missing when blocked or not configured.
    umami?: { track: (event: string, data?: Record<string, string>) => void };
  }
}

// Wrap every occurrence of each search word inside `text` in a <mark> so hits are
// visually highlighted. Words contain only letters and digits, so they are safe
// inside a regular expression. Longer words go first so they win over shorter ones.
function highlightMatch(text: string, query: string): React.ReactNode {
  const tokens = queryTokens(query);
  if (tokens.length === 0) return text;
  const pattern = [...tokens].sort((a, b) => b.length - a.length).join("|");
  const wanted = new Set(tokens);
  const parts = text.split(new RegExp(`(${pattern})`, "gi"));
  return parts.map((part, i) =>
    wanted.has(part.toLowerCase()) ? (
      <mark key={i} className="rounded-sm bg-[#fdf0a8] text-inherit">
        {part}
      </mark>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    ),
  );
}

// Cross-fade between the link and check icons instead of swapping them. Both icons
// stay in the DOM (one absolute-positioned) so the copied/idle change animates on
// both enter and exit. Values follow the contextual-icon spec: scale 0.25 -> 1,
// opacity 0 -> 1, blur 4px -> 0, eased with cubic-bezier(0.2, 0, 0, 1).
function CopyStateIcon({ copied, size }: { copied: boolean; size: string }) {
  const base = `absolute ${size} transition-[opacity,scale,filter] duration-300 ease-[cubic-bezier(0.2,0,0,1)]`;
  const shown = "opacity-100 scale-100 blur-0";
  const hidden = "opacity-0 scale-[0.25] blur-[4px]";
  return (
    <span className={`relative inline-flex ${size} items-center justify-center`}>
      <LinkIcon className={`${base} ${copied ? hidden : shown}`} />
      <Check className={`${base} text-emerald-600 ${copied ? shown : hidden}`} />
    </span>
  );
}

export default function Directory() {
  // Static directory data — available at build time so it renders on the server.
  const acronyms = defaultAcronyms;
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [sortBy, setSortBy] = useState<string>("acronym-asc");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  // Active category filters. Empty = show every category.
  const [activeCategories, setActiveCategories] = useState<Set<Category>>(new Set());

  const toggleCategory = (cat: Category) => {
    setActiveCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  // The entry opened most recently. Empty until a visitor opens one or follows a link.
  const [selectedId, setSelectedId] = useState<string>("");

  // Notification tooltip states (maps acronymId -> boolean when copied)
  const [copiedStates, setCopiedStates] = useState<Record<string, boolean>>({});

  // Profile Modal visibility
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  const [toast, setToast] = useState<{ message: string; ok: boolean } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Ref to the dialog container so focus can move into it when the modal opens.
  const modalRef = useRef<HTMLDivElement>(null);

  // Refs for keyboard-driven navigation: "/" jumps to search, arrow keys move
  // between the rendered cards inside the grid container.
  const searchInputRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  // Searches already recorded on this visit, so a repeat isn't counted twice.
  const loggedMisses = useRef<Set<string>>(new Set());

  // Move keyboard focus to the card at `index` (clamped to the rendered range).
  const focusCard = (index: number) => {
    const cards = gridRef.current?.querySelectorAll<HTMLElement>("[data-card-index]");
    if (!cards || cards.length === 0) return;
    const clamped = Math.max(0, Math.min(index, cards.length - 1));
    cards[clamped]?.focus();
  };

  // Global "/" shortcut focuses the search box — unless the user is already
  // typing in a field or the modal is open.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isModalOpen) return;
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isModalOpen]);

  // Deep link: open the modal for ?id=<acronym id> on first load. This runs only
  // on the client after hydration — the static prerender has no query string —
  // so setting state here is correct despite the set-state-in-effect rule.
  useEffect(() => {
    const idParam = new URLSearchParams(window.location.search).get("id");
    if (idParam && defaultAcronyms.some((a) => a.id === idParam)) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setSelectedId(idParam);
      setIsModalOpen(true);
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, []);

  // Close the modal and drop ?id= from the URL. If we pushed a history entry when
  // opening (the common case), pop it with back() so the popstate handler does the
  // closing and the entry doesn't linger. If the user instead deep-linked straight
  // to ?id=, there's nothing to pop, so just rewrite the URL in place.
  const closeModal = useCallback(() => {
    if (window.history.state?.acronymModal) {
      window.history.back();
    } else {
      window.history.replaceState({}, "", window.location.pathname);
      setIsModalOpen(false);
    }
  }, []);

  // Keep modal state in sync with browser navigation: Back/Forward (and our own
  // back() above) land here, where the URL's ?id= is the single source of truth.
  useEffect(() => {
    const onPopState = () => {
      const idParam = new URLSearchParams(window.location.search).get("id");
      if (idParam && defaultAcronyms.some((a) => a.id === idParam)) {
        setSelectedId(idParam);
        setIsModalOpen(true);
      } else {
        setIsModalOpen(false);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Popup behaviour: Escape closes, Tab stays inside, the page behind doesn't scroll,
  // and closing returns keyboard focus to wherever it was.
  useEffect(() => {
    if (!isModalOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeModal();
        return;
      }
      if (e.key !== "Tab") return;
      const dialog = modalRef.current;
      const focusable = dialog?.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea");
      if (!dialog || !focusable || focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === dialog)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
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
      previouslyFocused?.focus();
    };
  }, [isModalOpen, closeModal]);

  // Show one message at a time, restarting the timer so an older message can't
  // clear a newer one.
  const showToast = (message: string, ok: boolean) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ message, ok });
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  };

  // Copy text to the clipboard. Only report success once the browser confirms it:
  // some in-app browsers refuse clipboard access or don't provide it at all.
  const handleCopyText = async (id: string, text: string, e: React.MouseEvent, toastMsg?: string) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      showToast("Couldn't copy the link", false);
      return;
    }
    if (toastMsg) showToast(toastMsg, true);
    setCopiedStates(prev => ({ ...prev, [id]: true }));
    setTimeout(() => {
      setCopiedStates(prev => ({ ...prev, [id]: false }));
    }, 1800);
  };

  // Find currently highlighted acronym detail
  const currentSelectedAcronym = useMemo(() => {
    return acronyms.find(a => a.id === selectedId) || null;
  }, [acronyms, selectedId]);

  // Search & Filter & Sort Pipeline
  const filteredAndSortedAcronyms = useMemo(() => {
    const query = searchTerm.trim();
    let result = [...acronyms];

    // Filter by category (when one or more chips are active)
    if (activeCategories.size > 0) {
      result = result.filter((a) => activeCategories.has(a.category));
    }

    // Filter by text search. Strongest matches sort first; see matchTier.
    if (query !== "") {
      result = result.filter((a) => matchTier(a, query) !== null);
    }

    // The user's chosen sort — also the tie-breaker within a relevance tier.
    const bySort = (a: (typeof acronyms)[number], b: (typeof acronyms)[number]) => {
      switch (sortBy) {
        case "acronym-asc":
          return a.acronym.localeCompare(b.acronym);
        case "acronym-desc":
          return b.acronym.localeCompare(a.acronym);
        case "est-desc":
        case "est-asc": {
          // Entries with no established year always sort to the bottom, regardless
          // of direction — use ±Infinity as the missing-value sentinel.
          const ya = a.established ? parseInt(a.established) : (sortBy === "est-asc" ? Infinity : -Infinity);
          const yb = b.established ? parseInt(b.established) : (sortBy === "est-asc" ? Infinity : -Infinity);
          return sortBy === "est-asc" ? ya - yb : yb - ya;
        }
        default:
          return 1;
      }
    };

    result.sort((a, b) => {
      // While searching, strongest matches surface first; the chosen sort breaks ties.
      if (query !== "") {
        const tier = (matchTier(a, query) ?? 4) - (matchTier(b, query) ?? 4);
        if (tier !== 0) return tier;
      }
      return bySort(a, b);
    });

    return result;
  }, [acronyms, searchTerm, sortBy, activeCategories]);

  // Record a search with no results once the visitor pauses, so half-typed words
  // aren't logged. Skipped while a category filter is on, since the acronym may
  // simply be in another category.
  useEffect(() => {
    if (filteredAndSortedAcronyms.length > 0 || activeCategories.size > 0) return;
    const query = missQueryToLog(searchTerm);
    if (!query || loggedMisses.current.has(query)) return;
    const timer = setTimeout(() => {
      loggedMisses.current.add(query);
      window.umami?.track("search-miss", { query });
    }, 1500);
    return () => clearTimeout(timer);
  }, [filteredAndSortedAcronyms, activeCategories, searchTerm]);

  // Count of entries per category, for the filter chip labels.
  const categoryCounts = useMemo(() => {
    const counts = {} as Record<Category, number>;
    for (const cat of CATEGORY_ORDER) counts[cat] = 0;
    for (const a of acronyms) counts[a.category]++;
    return counts;
  }, [acronyms]);

  const handleSelectCard = (id: string) => {
    setSelectedId(id);
    setIsModalOpen(true);
    // Push a history entry tagged so closeModal/Back knows it can pop it. This
    // makes the modal shareable (URL carries ?id=) and Back-button dismissable.
    window.history.pushState({ acronymModal: true }, "", `${window.location.pathname}?id=${id}`);
  };

  return (
    <>
      {/* Search, Filter console */}
      <div className="rounded-xl border border-[#e0e0e0] bg-white p-5 shadow-xs" id="control-dashboard">
        <div className="flex flex-col gap-4">

          {/* Search Input and sorting settings */}
          <div className="flex flex-col md:flex-row gap-3.5 items-stretch md:items-center justify-between">

            {/* Sleek Search Frame */}
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-500">
                <Search className="h-4.5 w-4.5" />
              </div>
              <input
                ref={searchInputRef}
                type="text"
                className="w-full pl-10 pr-10 py-3 text-base sm:text-xs bg-[#fdfdfd] rounded-lg border border-[#e0e0e0] text-[#1a1a1a] placeholder:text-slate-500 focus:bg-white focus:ring-2 focus:ring-[#adc2d2]/30 focus:border-[#2a4d69] focus:outline-none transition"
                placeholder="Search acronyms"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    focusCard(0);
                  }
                }}
                id="acronym-search-input"
                aria-label="Search acronyms"
              />
              {searchTerm ? (
                <button
                  onClick={() => setSearchTerm("")}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-500 hover:text-slate-600"
                  id="clear-search-btn"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute inset-y-0 right-3 my-auto hidden h-5 items-center rounded border border-[#e0e0e0] bg-white px-1.5 font-mono text-[11px] font-semibold text-slate-500 sm:flex">
                  /
                </kbd>
              )}
            </div>

            {/* Layout controls & Sorting dropdown */}
            <div className="flex items-center gap-3 shrink-0">

              {/* Sort Order */}
              <div className="relative flex items-center flex-1 min-w-0 md:flex-none text-xs font-semibold text-slate-700 bg-white border border-[#e0e0e0] rounded-lg hover:bg-slate-50 transition focus-within:ring-2 focus-within:ring-[#2a4d69]/20 focus-within:border-[#2a4d69]">
                <div className="pointer-events-none absolute inset-y-0 left-0 pl-3 flex items-center">
                  <ArrowUpDown className="h-3.5 w-3.5 text-slate-500" />
                </div>
                <select
                  className="w-full appearance-none bg-transparent border-none py-2 pl-8 pr-8 focus:outline-none font-bold cursor-pointer m-0 leading-tight text-base sm:text-xs"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  id="sort-option-select"
                  aria-label="Sort acronyms"
                >
                  <option value="acronym-asc" className="font-medium">Sort: A to Z</option>
                  <option value="acronym-desc" className="font-medium">Sort: Z to A</option>
                  <option value="est-desc" className="font-medium">Sort: Newest</option>
                  <option value="est-asc" className="font-medium">Sort: Oldest</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 pr-2.5 flex items-center">
                  <ChevronDown className="h-4 w-4 text-slate-500" />
                </div>
              </div>

              {/* Grid/List Toggle */}
              <div className="flex bg-[#f5f5f5] rounded-[10px] p-1 shrink-0 border border-[#e0e0e0]/50">
                <button
                  onClick={() => setViewMode("grid")}
                  className={`p-2 rounded-md transition active:scale-[0.96] ${
                    viewMode === "grid" ? "bg-white text-slate-800 shadow-2xs" : "text-slate-500 hover:text-slate-600"
                  }`}
                  id="grid-layout-btn"
                  title="Grid View"
                  aria-label="Grid view"
                  aria-pressed={viewMode === "grid"}
                >
                  <Grid className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setViewMode("list")}
                  className={`p-2 rounded-md transition active:scale-[0.96] ${
                    viewMode === "list" ? "bg-white text-slate-800 shadow-2xs" : "text-slate-500 hover:text-slate-600"
                  }`}
                  id="list-layout-btn"
                  title="List View"
                  aria-label="List view"
                  aria-pressed={viewMode === "list"}
                >
                  <List className="h-3.5 w-3.5" />
                </button>
              </div>

            </div>
          </div>

          {/* Category filter chips */}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5" id="category-filter-row">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider font-mono mr-0.5">Filter</span>
            <button
              onClick={() => setActiveCategories(new Set())}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition active:scale-[0.97] ring-1 ${
                activeCategories.size === 0
                  ? "bg-[#2a4d69] text-white ring-[#2a4d69]"
                  : "bg-white text-slate-500 ring-slate-200 hover:ring-[#adc2d2]"
              }`}
              id="category-chip-all"
              aria-pressed={activeCategories.size === 0}
            >
              All
            </button>
            {CATEGORY_ORDER.map((cat) => {
              const active = activeCategories.has(cat);
              return (
                <button
                  key={cat}
                  onClick={() => toggleCategory(cat)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition active:scale-[0.97] ring-1 ${
                    active
                      ? CATEGORY_META[cat].badge
                      : "bg-white text-slate-500 ring-slate-200 hover:ring-[#adc2d2]"
                  }`}
                  id={`category-chip-${cat}`}
                  aria-pressed={active}
                >
                  {CATEGORY_META[cat].label}
                  <span className="text-[11px] font-mono tabular-nums opacity-80">{categoryCounts[cat]}</span>
                </button>
              );
            })}
          </div>

          {/* Plain-language meaning of each category */}
          <details className="text-xs text-slate-600" id="category-help">
            <summary className="cursor-pointer font-bold text-[#2a4d69] hover:text-[#1d354b]">
              What do these categories mean?
            </summary>
            <dl className="mt-2 space-y-1.5 leading-relaxed">
              {CATEGORY_ORDER.map((cat) => (
                <div key={cat}>
                  <dt className="inline font-bold text-slate-700">{CATEGORY_META[cat].label}: </dt>
                  <dd className="inline">{CATEGORY_META[cat].about}</dd>
                </div>
              ))}
            </dl>
          </details>

        </div>
      </div>

      {/* Master Registry Area (Full Width Grid Layout) */}
      <div className="w-full flex flex-col gap-4" id="registry-layout-row">

        {/* Quick counters & Registry indicators */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <p className="text-xs text-slate-500" aria-live="polite">
            {searchTerm.trim() || activeCategories.size > 0 ? "Showing " : ""}
            <strong className="text-slate-700 tabular-nums">{filteredAndSortedAcronyms.length}</strong>
            {searchTerm.trim() || activeCategories.size > 0 ? " matching" : ""}
            {filteredAndSortedAcronyms.length === 1 ? " acronym" : " acronyms"}
          </p>

          {(searchTerm || activeCategories.size > 0) && (
            <button
              onClick={() => {
                setSearchTerm("");
                setActiveCategories(new Set());
              }}
              className="text-xs font-bold text-[#2a4d69] hover:text-[#1d354b] transition active:scale-[0.96]"
              id="clear-all-filters-btn"
            >
              Clear filters
            </button>
          )}
        </div>

        {filteredAndSortedAcronyms.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#adc2d2] bg-white p-12 text-center" id="empty-state-view">
            <AlertCircle className="mx-auto h-12 w-12 text-slate-500" />
            <h3 className="mt-4 text-base font-bold text-slate-800 text-balance">
              {searchTerm.trim() ? <>No results for &ldquo;{searchTerm.trim()}&rdquo;</> : "No Acronyms Found"}
            </h3>
            <p className="mt-2 text-xs text-slate-500 max-w-md mx-auto text-pretty">
              Try a different keyword, or clear the search to browse the full list. If an
              acronym is missing, you can propose it for the directory.
            </p>
            <div className="mt-5 flex flex-col sm:flex-row items-center justify-center gap-3">
              {activeCategories.size === 0 && (
                <a
                  href={proposeUrlFor(searchTerm, siteConfig.proposeUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-[#2a4d69] px-4 py-2 text-xs font-bold text-white hover:bg-[#1d354b] transition active:scale-[0.96]"
                  id="empty-state-propose-link"
                >
                  Propose this acronym
                </a>
              )}
              <button
                onClick={() => {
                  setSearchTerm("");
                  setActiveCategories(new Set());
                }}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:border-[#adc2d2]/60 hover:bg-slate-50 transition active:scale-[0.96]"
                id="reset-empty-filters-btn"
              >
                Show All Acronyms
              </button>
            </div>
          </div>
        ) : (
          <div
            ref={gridRef}
            className={
              viewMode === "grid"
                ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
                : "flex flex-col gap-3.5"
            }
            id="acronyms-items-container"
          >
             {filteredAndSortedAcronyms.map((item, idx) => {
              const isSelected = item.id === selectedId;
              const isCopied = copiedStates[item.id] || false;

              return (
                <div
                  key={item.id}
                  className={`relative flex flex-col justify-between p-5 rounded-xl border transition cursor-pointer has-[[data-card-index]:focus-visible]:ring-2 has-[[data-card-index]:focus-visible]:ring-[#2a4d69]/40 ${
                    isSelected
                      ? "bg-[#f0f4f8] border-[#adc2d2] ring-2 ring-[#2a4d69]/10 shadow-xs"
                      : "bg-white border-[#e0e0e0] hover:border-[#adc2d2] hover:shadow-xs"
                  }`}
                  id={`acronym-card-${item.id}`}
                >
                  <div className="w-full">
                    {/* Header: Acronym and Copy buttons */}
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          data-card-index={idx}
                          aria-label={`View details for ${item.acronym} — ${item.fullName}`}
                          onClick={() => handleSelectCard(item.id)}
                          onKeyDown={(e) => {
                            if (e.key === "ArrowDown" || e.key === "ArrowRight") {
                              e.preventDefault();
                              focusCard(idx + 1);
                            } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                              e.preventDefault();
                              if (idx === 0) searchInputRef.current?.focus();
                              else focusCard(idx - 1);
                            }
                          }}
                          className="text-2xl font-black font-display tracking-tight text-slate-900 text-left focus:outline-none after:absolute after:inset-0 after:rounded-xl"
                        >
                          {highlightMatch(item.acronym, searchTerm)}
                        </button>
                        <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ring-1 ${CATEGORY_META[item.category].badge}`}>
                          {CATEGORY_META[item.category].label}
                        </span>
                        {item.established && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-500 font-mono tabular-nums flex items-center gap-0.5">
                            <Clock className="h-2.5 w-2.5" />
                            {item.established}
                          </span>
                        )}
                      </div>

                      <div className="relative z-10 flex items-center gap-1.5">
                        {/* Copy button */}
                        <button
                          onClick={(e) => {
                            const shareObj = new URL(window.location.href);
                            shareObj.searchParams.set("id", item.id);
                            handleCopyText(item.id, shareObj.toString(), e, "Link copied to clipboard");
                          }}
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-600 transition active:scale-[0.96]"
                          title="Copy link"
                          aria-label={`Copy link to ${item.acronym}`}
                          id={`copy-btn-${item.id}`}
                        >
                          <CopyStateIcon copied={isCopied} size="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Agency Subtitle */}
                    <p className={`mt-2 text-sm sm:text-xs font-bold text-pretty ${isSelected ? "text-[#2a4d69]" : "text-slate-700"}`}>
                      {highlightMatch(item.fullName, searchTerm)}
                    </p>

                    {/* Short Description */}
                    <p className="mt-3 text-sm sm:text-xs text-slate-600 line-clamp-3 leading-relaxed text-pretty">
                      {highlightMatch(item.description, searchTerm)}
                    </p>
                  </div>

                  {/* Card Bottom Indicator decoration */}
                  <div className="mt-5 flex items-center justify-end pt-3 border-t border-slate-100/75">
                    <span className="text-xs font-bold text-[#2a4d69] flex items-center gap-0.5 hover:translate-x-0.5 transition-transform">
                      Details
                      <ChevronRight className="h-3 w-3" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* PROFESSIONAL PROFILE INTEGRATED MODAL */}
      {isModalOpen && currentSelectedAcronym && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in"
          id="profile-detail-modal"
          onClick={() => closeModal()}
        >
          <div
            ref={modalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-modal-title"
            className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-scale-up border border-[#adc2d2]/45 focus:outline-none"
            id="profile-modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Profile Content Body */}
            <div className="p-6 md:p-8 flex flex-col gap-6 overflow-y-auto max-h-[80vh]">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2
                    id="profile-modal-title"
                    className="text-3xl sm:text-4xl [overflow-wrap:anywhere] font-black font-display tracking-tight text-[#1a1a1a]"
                  >
                    {currentSelectedAcronym.acronym}
                  </h2>
                  <h3 className="mt-2 text-sm font-bold text-slate-700 leading-relaxed font-sans text-balance">
                    {currentSelectedAcronym.fullName}
                  </h3>
                </div>
                <div className="flex items-center gap-1 shrink-0 -mt-1 -mr-1">
                  <button
                    onClick={(e) => {
                      const shareObj = new URL(window.location.href);
                      shareObj.searchParams.set("id", currentSelectedAcronym.id);
                      handleCopyText(`share-${currentSelectedAcronym.id}`, shareObj.toString(), e, "Link copied to clipboard");
                    }}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-600 transition active:scale-[0.96]"
                    title="Copy link"
                    aria-label={`Copy link to ${currentSelectedAcronym.acronym}`}
                  >
                    <CopyStateIcon
                      copied={!!copiedStates[`share-${currentSelectedAcronym.id}`]}
                      size="h-5 w-5"
                    />
                  </button>
                  <button
                    onClick={() => closeModal()}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition active:scale-[0.96]"
                    id="close-modal-x-btn"
                    aria-label="Close"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="border-y border-slate-100 py-4 font-mono text-xs flex items-start gap-8">
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Established</span>
                  <span className="mt-1 block font-semibold text-slate-700 tabular-nums flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-[#2a4d69] shrink-0" />
                    {currentSelectedAcronym.established || "N/A"}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Category</span>
                  <span className={`mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${CATEGORY_META[currentSelectedAcronym.category].badge}`}>
                    {CATEGORY_META[currentSelectedAcronym.category].label}
                  </span>
                </div>
              </div>

              {/* Description */}
              <div>
                <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider font-mono">Overview</h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 whitespace-pre-line text-pretty">
                  {currentSelectedAcronym.description}
                </p>
                {currentSelectedAcronym.website && (
                  <a
                    href={currentSelectedAcronym.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#2a4d69] hover:text-[#1d354b]"
                    id="modal-website-link"
                  >
                    Official website
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>

            {/* Modal Bottom Actions Footer */}
            <div className="bg-slate-50 border-t border-slate-100 px-6 py-4 flex items-center justify-between gap-4 shrink-0">
              <a
                href={correctionUrlFor(currentSelectedAcronym.acronym, currentSelectedAcronym.fullName)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-slate-500 hover:text-slate-700 underline underline-offset-2"
                id="modal-report-link"
              >
                Report a mistake
              </a>
              <button
                onClick={() => closeModal()}
                className="rounded-lg bg-[#2a4d69] px-6 py-2 text-xs font-bold text-white hover:bg-[#1d354b] transition active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2"
                id="modal-close-action-btn"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-6 py-3 rounded-full shadow-lg text-sm font-medium flex items-center gap-2 animate-fade-in-up"
        >
          {toast.ok ? (
            <Check className="h-4 w-4 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 text-amber-400" />
          )}
          {toast.message}
        </div>
      )}
    </>
  );
}
