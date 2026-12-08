"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  acronymsData as defaultAcronyms,
  CATEGORY_META,
  CATEGORY_ORDER,
  type Acronym,
  type Category,
} from "../lib/acronyms";
import {
  fuzzySuggestions,
  matchTier,
  missQueryToLog,
  proposeUrlFor,
  queryTokens,
} from "../lib/search";
import { correctionUrlFor, siteConfig } from "../lib/site";
import {
  ExternalLink,
  Search,
  Check,
  Copy,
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
  Info,
} from "lucide-react";

declare global {
  interface Window {
    // Set by the Umami script in layout.tsx. Missing when blocked or not configured.
    umami?: { track: (event: string, data?: Record<string, string>) => void };
  }
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

const MODAL_FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Short uppercase acronym-like aliases eligible for cross-reference detection
// (e.g. HEART, KSAC, MOAF), skipping multi-word names and normal prose words.
const SHORT_UPPERCASE_ALIAS_RE = /^[A-Z0-9/&-]{2,8}$/;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseCategoriesParam(raw: string | null): Set<Category> {
  if (!raw) return new Set();
  const valid = raw
    .split(",")
    .map((c) => c.trim())
    .filter((c): c is Category => c in CATEGORY_META);
  return new Set(valid);
}

function setsEqual<T>(a: Set<T>, b: Set<T>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
}

// Build a clean share URL for a specific entry — never forwarding inbound
// tracking parameters (?utm_*, ?fbclid=, etc.) or active directory filters.
function buildShareUrl(id: string): string {
  const shareObj = new URL(window.location.pathname, window.location.origin);
  shareObj.searchParams.set("id", id);
  return shareObj.toString();
}

// Update only the specified directory query parameters while preserving any
// other parameters currently in the address bar (e.g. ?id= when filtering).
function buildNextUrl(updates: {
  q?: string | null;
  cat?: Set<Category> | null;
  id?: string | null;
}): string {
  const params = new URLSearchParams(window.location.search);
  if ("q" in updates) {
    const q = updates.q?.trim() ?? "";
    if (q) params.set("q", q);
    else params.delete("q");
  }
  if ("cat" in updates) {
    const cats = updates.cat
      ? CATEGORY_ORDER.filter((c) => updates.cat!.has(c))
      : [];
    if (cats.length > 0) params.set("cat", cats.join(","));
    else params.delete("cat");
  }
  if ("id" in updates) {
    if (updates.id) params.set("id", updates.id);
    else params.delete("id");
  }
  const qs = params.toString();
  return qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
}

// Return the first alias that matches the active search query, so cards can
// show why an entry matched when the visitor searched by an alternate name.
function firstMatchingAlias(aliases: string[] | undefined, query: string): string | null {
  if (!aliases || aliases.length === 0) return null;
  const tokens = queryTokens(query);
  if (tokens.length === 0) return null;
  const joined = tokens.join("");
  return (
    aliases.find((alias) => {
      const normalized = alias.toLowerCase().replace(/['’.]/g, "");
      const compactAlias = alias.toLowerCase().replace(/[^a-z0-9]/g, "");
      return compactAlias.includes(joined) || tokens.every((t) => normalized.includes(t));
    }) ?? null
  );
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
      <mark key={i} className="rounded-sm bg-[#fdf0a8] text-inherit dark:bg-amber-400/30 dark:text-amber-100">
        {part}
      </mark>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    ),
  );
}

// Cross-fade between the idle (link or copy) and check icons instead of swapping
// them. Both icons stay in the DOM (one absolute-positioned) so the copied/idle
// change animates on both enter and exit. Values follow the contextual-icon spec:
// scale 0.25 -> 1, opacity 0 -> 1, blur 4px -> 0, eased with cubic-bezier(0.2, 0, 0, 1).
function CopyStateIcon({
  copied,
  size,
  icon = "link",
}: {
  copied: boolean;
  size: string;
  icon?: "link" | "copy";
}) {
  const base = `absolute ${size} transition-[opacity,scale,filter] duration-300 ease-[cubic-bezier(0.2,0,0,1)]`;
  const shown = "opacity-100 scale-100 blur-[0px]";
  const hidden = "opacity-0 scale-[0.25] blur-[4px]";
  return (
    <span aria-hidden="true" className={`relative inline-flex ${size} items-center justify-center shrink-0`}>
      {icon === "copy" ? (
        <Copy className={`${base} ${copied ? hidden : shown}`} />
      ) : (
        <LinkIcon className={`${base} ${copied ? hidden : shown}`} />
      )}
      <Check className={`${base} text-emerald-600 dark:text-emerald-400 ${copied ? shown : hidden}`} />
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

  // Compact Category Help disclosure panel toggle
  const [showCategoryHelp, setShowCategoryHelp] = useState<boolean>(false);

  const [toast, setToast] = useState<{ message: string; ok: boolean } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copiedTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  // Track initial client hydration so mount never wipes incoming ?q= / ?cat= params.
  const didHydrate = useRef<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);

  // Ref to the dialog container so focus can move into it when the modal opens.
  const modalRef = useRef<HTMLDivElement>(null);

  // Refs for keyboard-driven navigation: "/" jumps to search, arrow keys move
  // between the rendered cards inside the grid/list container.
  const searchInputRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  // Searches already recorded on this visit, so a repeat isn't counted twice.
  const loggedMisses = useRef<Set<string>>(new Set());

  // Clear all pending toast and copy-state timers on unmount.
  useEffect(() => {
    const copyTimersMap = copiedTimers.current;
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      Object.values(copyTimersMap).forEach(clearTimeout);
    };
  }, []);

  // Move keyboard focus to the card at `index` (clamped to the rendered range).
  const focusCard = (index: number) => {
    const cards = gridRef.current?.querySelectorAll<HTMLElement>("[data-card-index]");
    if (!cards || cards.length === 0) return;
    const clamped = Math.max(0, Math.min(index, cards.length - 1));
    cards[clamped]?.focus();
  };

  const handleCardKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      focusCard(idx + 1);
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      if (idx === 0) searchInputRef.current?.focus();
      else focusCard(idx - 1);
    }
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

  // Deep link hydration: read ?q=, ?cat=, and ?id= on first client load. This runs
  // only on the client after hydration — the static prerender has no query string —
  // so setting state here is correct despite the set-state-in-effect rule.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qParam = params.get("q");
    const catParam = params.get("cat");
    const idParam = params.get("id");

    /* eslint-disable react-hooks/set-state-in-effect */
    if (qParam) {
      setSearchTerm(qParam);
    }
    const parsedCats = parseCategoriesParam(catParam);
    if (parsedCats.size > 0) {
      setActiveCategories(parsedCats);
    }
    if (idParam && defaultAcronyms.some((a) => a.id === idParam)) {
      setSelectedId(idParam);
      setIsModalOpen(true);
    }
    didHydrate.current = true;
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // Sync active ?q= and ?cat= filters into the URL once initial hydration has
  // committed, while preserving ?id= if the modal is open.
  useEffect(() => {
    if (!hydrated || !didHydrate.current) return;
    const nextUrl = buildNextUrl({ q: searchTerm, cat: activeCategories });
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(window.history.state, "", nextUrl);
    }
  }, [hydrated, searchTerm, activeCategories]);

  // Close the modal and drop ?id= from the URL while preserving active ?q= / ?cat=.
  // If we pushed a history entry when opening (the common case), pop it with back()
  // so the popstate handler does the closing and the entry doesn't linger. If the
  // user deep-linked straight to ?id=, rewrite the URL in place instead.
  const closeModal = useCallback(() => {
    if (window.history.state?.acronymModal) {
      window.history.back();
    } else {
      const nextUrl = buildNextUrl({ id: null });
      window.history.replaceState(window.history.state, "", nextUrl);
      setIsModalOpen(false);
    }
  }, []);

  // Keep modal and filter state in sync with browser navigation: Back/Forward
  // (and our own back() above) land here, where the URL is the single source of truth.
  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const qParam = params.get("q") ?? "";
      const nextCats = parseCategoriesParam(params.get("cat"));
      const idParam = params.get("id");

      setSearchTerm((prev) => (prev === qParam ? prev : qParam));
      setActiveCategories((prev) => (setsEqual(prev, nextCats) ? prev : nextCats));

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
      const focusable = dialog?.querySelectorAll<HTMLElement>(MODAL_FOCUSABLE_SELECTOR);
      if (!dialog || !focusable || focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === dialog || !dialog.contains(active))) {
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
      if (previouslyFocused && previouslyFocused !== document.body && document.contains(previouslyFocused)) {
        previouslyFocused.focus();
      }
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
  const handleCopyText = async (
    id: string,
    text: string,
    e: React.MouseEvent,
    toastMsg?: string,
    errorMsg = "Couldn't copy the link",
  ) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      showToast(errorMsg, false);
      return;
    }
    if (toastMsg) showToast(toastMsg, true);
    if (copiedTimers.current[id]) clearTimeout(copiedTimers.current[id]);
    setCopiedStates((prev) => ({ ...prev, [id]: true }));
    copiedTimers.current[id] = setTimeout(() => {
      setCopiedStates((prev) => ({ ...prev, [id]: false }));
      delete copiedTimers.current[id];
    }, 1800);
  };

  // Find currently highlighted acronym detail
  const currentSelectedAcronym = useMemo(() => {
    return acronyms.find((a) => a.id === selectedId) || null;
  }, [acronyms, selectedId]);

  // Cross-references: other entries whose exact acronym or short uppercase alias
  // appears as a whole word inside the open entry's description (excluding self,
  // deduplicated by id).
  const mentionedAcronyms = useMemo(() => {
    if (!currentSelectedAcronym) return [];
    const desc = currentSelectedAcronym.description;
    const seen = new Set<string>();
    const matches: Acronym[] = [];
    for (const other of acronyms) {
      if (other.id === currentSelectedAcronym.id || seen.has(other.id)) continue;
      const upper = other.acronym.toUpperCase();
      let matched = false;
      if (upper.length >= 2) {
        const upperPattern = new RegExp(`\\b${escapeRegExp(upper)}\\b`);
        matched =
          upperPattern.test(desc) ||
          (other.acronym !== upper && new RegExp(`\\b${escapeRegExp(other.acronym)}\\b`).test(desc));
      }
      if (!matched && other.aliases && other.aliases.length > 0) {
        matched = other.aliases.some(
          (alias) =>
            SHORT_UPPERCASE_ALIAS_RE.test(alias) &&
            new RegExp(`\\b${escapeRegExp(alias)}\\b`).test(desc),
        );
      }
      if (matched) {
        seen.add(other.id);
        matches.push(other);
      }
    }
    return matches;
  }, [acronyms, currentSelectedAcronym]);

  // Search & Filter & Sort Pipeline
  const filteredAndSortedAcronyms = useMemo(() => {
    const query = searchTerm.trim();
    let result = [...acronyms];

    // Filter by category (when one or more chips are active)
    if (activeCategories.size > 0) {
      result = result.filter((a) => activeCategories.has(a.category));
    }

    // Filter by text search and precompute matchTier once per entry before sorting.
    const tiers = new Map<string, number>();
    if (query !== "") {
      result = result.filter((a) => {
        const tier = matchTier(a, query);
        if (tier === null) return false;
        tiers.set(a.id, tier);
        return true;
      });
    }

    // The user's chosen sort — also the tie-breaker within a relevance tier.
    const bySort = (a: Acronym, b: Acronym) => {
      switch (sortBy) {
        case "acronym-asc":
          return a.acronym.localeCompare(b.acronym);
        case "acronym-desc":
          return b.acronym.localeCompare(a.acronym);
        case "est-desc":
        case "est-asc": {
          // Entries with no established year always sort to the bottom, regardless
          // of direction — use ±Infinity as the missing-value sentinel.
          const ya = a.established ? parseInt(a.established, 10) : (sortBy === "est-asc" ? Infinity : -Infinity);
          const yb = b.established ? parseInt(b.established, 10) : (sortBy === "est-asc" ? Infinity : -Infinity);
          if (ya !== yb) return sortBy === "est-asc" ? ya - yb : yb - ya;
          return a.acronym.localeCompare(b.acronym);
        }
        default:
          return 0;
      }
    };

    result.sort((a, b) => {
      // While searching, strongest matches surface first; the chosen sort breaks ties.
      if (query !== "") {
        const tier = (tiers.get(a.id) ?? 4) - (tiers.get(b.id) ?? 4);
        if (tier !== 0) return tier;
      }
      return bySort(a, b);
    });

    return result;
  }, [acronyms, searchTerm, sortBy, activeCategories]);

  // Fuzzy "Did you mean?" suggestions when a 3+ character search yields no hits.
  // Prefers the active category pool when filtered, falling back to the full list
  // if the active categories have no close matches.
  const suggestions = useMemo<Acronym[]>(() => {
    const trimmed = searchTerm.trim();
    if (filteredAndSortedAcronyms.length > 0 || trimmed.length < 3) return [];
    const pool =
      activeCategories.size > 0
        ? acronyms.filter((a) => activeCategories.has(a.category))
        : acronyms;
    const inPool = fuzzySuggestions(pool, trimmed, 4);
    if (inPool.length > 0 || activeCategories.size === 0) return inPool;
    return fuzzySuggestions(acronyms, trimmed, 4);
  }, [acronyms, activeCategories, filteredAndSortedAcronyms.length, searchTerm]);

  // Map each starting letter present in the current list to the first matching index.
  const showAlphaJump =
    (sortBy === "acronym-asc" || sortBy === "acronym-desc") &&
    filteredAndSortedAcronyms.length > 12;

  const letterFirstIndex = useMemo(() => {
    const map = new Map<string, number>();
    filteredAndSortedAcronyms.forEach((item, idx) => {
      const letter = item.acronym[0]?.toUpperCase();
      if (letter && !map.has(letter)) {
        map.set(letter, idx);
      }
    });
    return map;
  }, [filteredAndSortedAcronyms]);

  const handleJumpToLetter = (letter: string) => {
    const idx = letterFirstIndex.get(letter);
    if (idx === undefined) return;
    const targetItem = filteredAndSortedAcronyms[idx];
    if (!targetItem) return;
    const cardEl = document.getElementById(`acronym-card-${targetItem.id}`);
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    cardEl?.scrollIntoView({
      behavior: prefersReduced ? "auto" : "smooth",
      block: "center",
    });
    const btn = cardEl?.querySelector<HTMLElement>("[data-card-index]");
    btn?.focus({ preventScroll: true });
  };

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
    const nextUrl = buildNextUrl({ q: searchTerm, cat: activeCategories, id });
    window.history.pushState({ acronymModal: true }, "", nextUrl);
  };

  // Apply a "Did you mean?" suggestion and open its detail modal in one click.
  // Updates the base history entry to the corrected query first so closing the
  // modal returns to the matching entry instead of the typo's empty state.
  const handleSelectSuggestion = (item: Acronym) => {
    const nextCategories =
      activeCategories.size > 0 && !activeCategories.has(item.category)
        ? new Set<Category>()
        : activeCategories;
    setSearchTerm(item.acronym);
    if (nextCategories !== activeCategories) {
      setActiveCategories(nextCategories);
    }
    const baseUrl = buildNextUrl({ q: item.acronym, cat: nextCategories, id: null });
    window.history.replaceState(window.history.state, "", baseUrl);
    const modalUrl = buildNextUrl({ q: item.acronym, cat: nextCategories, id: item.id });
    window.history.pushState({ acronymModal: true }, "", modalUrl);
    setSelectedId(item.id);
    setIsModalOpen(true);
  };

  // Switch the open modal directly to a cross-referenced entry using replaceState
  // so browser Back still dismisses the modal cleanly in a single step.
  const handleSwitchModalEntry = (id: string) => {
    setSelectedId(id);
    const nextUrl = buildNextUrl({ id });
    window.history.replaceState(window.history.state, "", nextUrl);
    modalRef.current?.querySelector<HTMLElement>("[data-modal-scroll]")?.scrollTo({ top: 0 });
    modalRef.current?.focus();
  };

  // Filter the directory by the open entry's category and close the modal without
  // racing against an async history.back() pop.
  const handleFilterByCategoryFromModal = (cat: Category) => {
    const nextCategories = new Set<Category>([cat]);
    setActiveCategories(nextCategories);
    setSearchTerm("");
    setIsModalOpen(false);
    const nextUrl = buildNextUrl({ q: "", cat: nextCategories, id: null });
    window.history.replaceState({}, "", nextUrl);
  };

  return (
    <>
      {/* Search, Filter console */}
      <div className="surface-card rounded-2xl p-3.5 sm:p-5" id="control-dashboard">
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
                className="w-full pl-10 pr-11 py-2.5 sm:py-3 text-base sm:text-sm bg-[#fafbfa] hover:bg-white rounded-lg border border-slate-200/90 text-[#1a1a1a] placeholder:text-slate-500 focus:bg-white focus:ring-2 focus:ring-[#adc2d2]/35 focus:border-[#2a4d69] focus:outline-none dark:bg-[#0b1118] dark:hover:bg-[#0e151d] dark:border-white/12 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:bg-[#0e151d] dark:focus:border-[#81b29a] dark:focus:ring-[#81b29a]/25 transition-[background-color,border-color,box-shadow] duration-150"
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
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute inset-y-0 right-0 flex min-w-[42px] items-center justify-center rounded-r-lg px-3 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-[color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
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
                  <ArrowUpDown aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                </div>
                <select
                  className="w-full min-h-[42px] select-clean appearance-none bg-transparent dark:text-slate-100 border-0 outline-none py-2 pl-8.5 pr-8 focus:outline-none font-bold cursor-pointer m-0 leading-tight text-base sm:text-sm"
                  style={{ WebkitAppearance: "none", appearance: "none", backgroundImage: "none" }}
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  id="sort-option-select"
                  aria-label="Sort acronyms"
                >
                  <option value="acronym-asc" className="font-medium dark:bg-[#15202b] dark:text-slate-100">Sort: A to Z</option>
                  <option value="acronym-desc" className="font-medium dark:bg-[#15202b] dark:text-slate-100">Sort: Z to A</option>
                  <option value="est-desc" className="font-medium dark:bg-[#15202b] dark:text-slate-100">Sort: Newest</option>
                  <option value="est-asc" className="font-medium dark:bg-[#15202b] dark:text-slate-100">Sort: Oldest</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 pr-2.5 flex items-center">
                  <ChevronDown aria-hidden="true" className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                </div>
              </div>

              {/* Grid/List Toggle */}
              <div className="flex bg-[#f5f5f5] dark:bg-[#0b1118] rounded-[10px] p-1 shrink-0 border border-slate-200/75 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`min-h-[38px] min-w-[38px] inline-flex items-center justify-center p-2 rounded-md transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 ${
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
                  onClick={() => setViewMode("list")}
                  className={`min-h-[38px] min-w-[38px] inline-flex items-center justify-center p-2 rounded-md transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 ${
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
                  onClick={() => setActiveCategories(new Set())}
                  className={`shrink-0 min-h-[36px] sm:min-h-[38px] inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1.5 text-xs font-bold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.96] ring-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 ${
                    activeCategories.size === 0
                      ? "bg-[#2a4d69] text-white ring-[#2a4d69] dark:bg-[#81b29a] dark:text-[#0e151d] dark:ring-[#81b29a]"
                      : "bg-white text-slate-600 ring-slate-200 hover:ring-[#adc2d2] hover:text-slate-800 dark:bg-[#0b1118] dark:text-slate-300 dark:ring-white/12 dark:hover:ring-[#81b29a]/40 dark:hover:bg-[#1d2c3b] dark:hover:text-slate-100"
                  }`}
                  id="category-chip-all"
                  aria-pressed={activeCategories.size === 0}
                >
                  All
                  <span className="text-[11px] font-mono tabular-nums opacity-80">{acronyms.length}</span>
                </button>
                {CATEGORY_ORDER.map((cat) => {
                  const active = activeCategories.has(cat);
                  return (
                    <button
                      type="button"
                      key={cat}
                      onClick={() => toggleCategory(cat)}
                      className={`shrink-0 min-h-[36px] sm:min-h-[38px] inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1.5 text-xs font-bold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.96] ring-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 ${
                        active
                          ? CATEGORY_META[cat].badge
                          : "bg-white text-slate-600 ring-slate-200 hover:ring-[#adc2d2] hover:text-slate-800 dark:bg-[#0b1118] dark:text-slate-300 dark:ring-white/12 dark:hover:ring-[#81b29a]/40 dark:hover:bg-[#1d2c3b] dark:hover:text-slate-100"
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
                  <dt className="inline font-bold text-slate-700 dark:text-slate-100">{CATEGORY_META[cat].label}: </dt>
                  <dd className="inline">{CATEGORY_META[cat].about}</dd>
                </div>
              ))}
            </dl>
          )}

        </div>
      </div>

      {/* Master Registry Area (Full Width Grid / Compact List Layout) */}
      <div className="w-full flex flex-col gap-4" id="registry-layout-row">

        {/* Quick counters & Registry indicators */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-slate-200/80 dark:border-white/10 pb-2.5 sm:pb-3">
          <p className="text-sm text-slate-600 dark:text-slate-400" aria-live="polite">
            {searchTerm.trim() || activeCategories.size > 0 ? "Showing " : ""}
            <strong className="text-slate-800 dark:text-slate-100 tabular-nums">{filteredAndSortedAcronyms.length}</strong>
            {searchTerm.trim() || activeCategories.size > 0 ? " matching" : ""}
            {filteredAndSortedAcronyms.length === 1 ? " acronym" : " acronyms"}
          </p>

          <div className="flex items-center gap-1.5 sm:gap-2 -mr-2">
            <button
              type="button"
              onClick={() => setShowCategoryHelp((prev) => !prev)}
              aria-expanded={showCategoryHelp}
              aria-controls="category-help"
              id="category-help-btn"
              className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-md pl-2 pr-2.5 py-1 text-xs font-bold transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 ${
                showCategoryHelp
                  ? "bg-[#f0f4f8] text-[#2a4d69] dark:bg-white/10 dark:text-[#8ab8dc] dark:hover:text-[#b2d3ec]"
                  : "text-slate-600 hover:bg-[#f0f4f8] hover:text-[#2a4d69] dark:text-[#8ab8dc] dark:hover:bg-white/8 dark:hover:text-[#b2d3ec]"
              }`}
            >
              <Info aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              Category guide
            </button>

            {(searchTerm || activeCategories.size > 0) && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setActiveCategories(new Set());
                }}
                className="min-h-[36px] inline-flex items-center rounded-md px-2.5 py-1 text-xs sm:text-sm font-bold text-[#2a4d69] hover:text-[#1d354b] hover:bg-[#f0f4f8] dark:text-[#8ab8dc] dark:hover:text-[#b2d3ec] dark:hover:bg-white/8 transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                id="clear-all-filters-btn"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Compact A–Z Quick-Jump Bar */}
        {showAlphaJump && (
          <nav
            aria-label="Jump to letter"
            id="alpha-jump-bar"
            className="relative surface-card rounded-xl py-1 px-1.5"
          >
            <div className="w-full overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-0.5 w-max mx-auto pr-6 sm:pr-0">
                {ALPHABET.map((letter) => {
                  const hasMatch = letterFirstIndex.has(letter);
                  return (
                    <button
                      key={letter}
                      type="button"
                      disabled={!hasMatch}
                      onClick={() => handleJumpToLetter(letter)}
                      aria-label={
                        hasMatch
                          ? `Jump to acronyms starting with ${letter}`
                          : `No acronyms starting with ${letter}`
                      }
                      className={`min-h-[36px] min-w-[32px] sm:min-h-[34px] sm:min-w-[28px] lg:min-w-[32px] shrink-0 rounded-lg font-mono text-xs font-bold tabular-nums transition-[background-color,color,transform] duration-150 ${
                        hasMatch
                          ? "text-[#2a4d69] hover:bg-[#f0f4f8] hover:text-[#1d354b] dark:text-[#8ab8dc] dark:hover:bg-white/8 dark:hover:text-white active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                          : "text-slate-300 dark:text-slate-600 cursor-default"
                      }`}
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-1 right-1 w-8 rounded-r-lg bg-gradient-to-l from-white dark:from-[#15202b] to-transparent sm:hidden"
            />
          </nav>
        )}

        {filteredAndSortedAcronyms.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#adc2d2] bg-white dark:border-white/15 dark:bg-[#15202b] px-6 py-10 sm:p-12 text-center" id="empty-state-view">
            <AlertCircle aria-hidden="true" className="mx-auto h-12 w-12 text-slate-500 dark:text-slate-400" />
            <h3 className="mt-4 text-base font-bold text-slate-800 dark:text-slate-100 text-balance">
              {searchTerm.trim() ? <>No results for &ldquo;{searchTerm.trim()}&rdquo;</> : "No Acronyms Found"}
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto text-pretty">
              Try a different keyword, or clear the search to browse the full list. If an
              acronym is missing, you can propose it for the directory.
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
                      onClick={() => handleSelectSuggestion(item)}
                      className="min-h-[38px] max-w-full inline-flex items-center gap-2 rounded-lg border border-[#adc2d2] bg-[#fcfdfd] px-3 py-1.5 text-left text-sm transition-[background-color,border-color,transform] duration-150 hover:border-[#2a4d69]/60 hover:bg-[#f0f4f8] dark:border-white/12 dark:bg-[#0b1118] dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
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
              {activeCategories.size === 0 && (
                <a
                  href={proposeUrlFor(searchTerm, siteConfig.proposeUrl, siteConfig.proposeAcronymField)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] inline-flex items-center rounded-lg bg-[#2a4d69] px-4 py-2 text-sm font-bold text-white hover:bg-[#1d354b] dark:bg-[#2a4d69] dark:hover:bg-[#355f80] transition-[background-color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-[#81b29a]/60 dark:focus-visible:ring-offset-[#15202b]"
                  id="empty-state-propose-link"
                >
                  Propose this acronym
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setActiveCategories(new Set());
                }}
                className="min-h-[40px] inline-flex items-center rounded-lg border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:border-[#adc2d2] hover:bg-slate-50 dark:border-white/12 dark:bg-[#0b1118] dark:text-slate-200 dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] dark:hover:text-white transition-[background-color,border-color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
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
                ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5"
                : "flex flex-col gap-2.5"
            }
            id="acronyms-items-container"
          >
            {filteredAndSortedAcronyms.map((item, idx) => {
              const isSelected = item.id === selectedId;
              const isCopied = copiedStates[item.id] || false;
              const matchedAlias = firstMatchingAlias(item.aliases, searchTerm);

              if (viewMode === "list") {
                return (
                  <div
                    key={item.id}
                    className={`group relative scroll-mt-20 flex items-center justify-between gap-3 sm:gap-4 px-4 py-3 surface-card surface-card-interactive rounded-2xl cursor-pointer has-[[data-card-index]:focus-visible]:ring-2 has-[[data-card-index]:focus-visible]:ring-[#2a4d69]/40 dark:has-[[data-card-index]:focus-visible]:ring-[#81b29a]/50 ${
                      isSelected ? "bg-[#f0f5f7] ring-2 ring-[#2a4d69]/30 dark:bg-[#1b2b3a] dark:ring-[#81b29a]/40" : ""
                    }`}
                    id={`acronym-card-${item.id}`}
                  >
                    <div className="min-w-0 flex-1 flex flex-col md:flex-row md:items-center gap-1.5 md:gap-4">
                      <div className="flex items-center gap-2 md:w-36 lg:w-40 shrink-0">
                        <button
                          type="button"
                          data-card-index={idx}
                          aria-label={`View details for ${item.acronym} — ${item.fullName}`}
                          onClick={() => handleSelectCard(item.id)}
                          onKeyDown={(e) => handleCardKeyDown(e, idx)}
                          className="text-lg sm:text-xl font-black font-display tracking-tight text-slate-900 dark:text-slate-100 text-left focus:outline-none after:absolute after:inset-0 after:rounded-2xl cursor-pointer"
                        >
                          {highlightMatch(item.acronym, searchTerm)}
                        </button>
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-bold leading-snug text-pretty md:line-clamp-2 ${isSelected ? "text-[#2a4d69] dark:text-[#8ab8dc]" : "text-slate-700 dark:text-slate-200"}`}>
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
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 whitespace-nowrap ${CATEGORY_META[item.category].badge}`}>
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

                    <div className="flex items-center gap-1 shrink-0">
                      <div className="relative z-10">
                        <button
                          type="button"
                          onClick={(e) => {
                            handleCopyText(item.id, buildShareUrl(item.id), e, "Link copied to clipboard");
                          }}
                          className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-white/8 dark:hover:text-[#8ab8dc] transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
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
                  key={item.id}
                  className={`group relative scroll-mt-20 flex flex-col justify-between p-4 sm:p-5 surface-card surface-card-interactive rounded-2xl cursor-pointer has-[[data-card-index]:focus-visible]:ring-2 has-[[data-card-index]:focus-visible]:ring-[#2a4d69]/40 dark:has-[[data-card-index]:focus-visible]:ring-[#81b29a]/50 ${
                    isSelected ? "bg-[#f0f5f7] ring-2 ring-[#2a4d69]/30 dark:bg-[#1b2b3a] dark:ring-[#81b29a]/40" : ""
                  }`}
                  id={`acronym-card-${item.id}`}
                >
                  <div className="w-full">
                    {/* Header: Acronym and Copy button */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          data-card-index={idx}
                          aria-label={`View details for ${item.acronym} — ${item.fullName}`}
                          onClick={() => handleSelectCard(item.id)}
                          onKeyDown={(e) => handleCardKeyDown(e, idx)}
                          className="text-2xl font-black font-display tracking-tight text-slate-900 dark:text-slate-100 text-left focus:outline-none after:absolute after:inset-0 after:rounded-2xl cursor-pointer"
                        >
                          {highlightMatch(item.acronym, searchTerm)}
                        </button>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${CATEGORY_META[item.category].badge}`}>
                          {CATEGORY_META[item.category].label}
                        </span>
                        {item.established && (
                          <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 font-mono tabular-nums inline-flex items-center gap-0.5">
                            <Clock aria-hidden="true" className="h-2.5 w-2.5" />
                            {item.established}
                          </span>
                        )}
                      </div>

                      <div className="relative z-10 flex items-center gap-1.5 -mt-1 -mr-1">
                        {/* Copy button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            handleCopyText(item.id, buildShareUrl(item.id), e, "Link copied to clipboard");
                          }}
                          className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-white/8 dark:hover:text-[#8ab8dc] transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                          title="Copy link"
                          aria-label={`Copy link to ${item.acronym}`}
                          id={`copy-btn-${item.id}`}
                        >
                          <CopyStateIcon copied={isCopied} size="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Agency Subtitle */}
                    <p className={`mt-2 text-sm font-bold text-pretty ${isSelected ? "text-[#2a4d69] dark:text-[#8ab8dc]" : "text-slate-700 dark:text-slate-200"}`}>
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
            })}
          </div>
        )}
      </div>

      {/* PROFESSIONAL PROFILE INTEGRATED MODAL */}
      {isModalOpen && currentSelectedAcronym && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-xs animate-fade-in"
          id="profile-detail-modal"
          onClick={() => closeModal()}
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
            <div data-modal-scroll className="p-6 md:p-8 flex flex-col gap-6 overflow-y-auto max-h-[80vh]">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2
                    id="profile-modal-title"
                    className="text-3xl sm:text-4xl [overflow-wrap:anywhere] font-black font-display tracking-tight text-[#1a1a1a] dark:text-slate-100"
                  >
                    {currentSelectedAcronym.acronym}
                  </h2>
                  <h3 className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-200 leading-relaxed font-sans text-balance">
                    {currentSelectedAcronym.fullName}
                  </h3>
                  {currentSelectedAcronym.aliases && currentSelectedAcronym.aliases.length > 0 && (
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      <span className="text-slate-500 dark:text-slate-400">Also known as: </span>
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {currentSelectedAcronym.aliases.map((alias, idx) => (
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
                    id="modal-copy-text-btn"
                    onClick={(e) => {
                      handleCopyText(
                        `text-${currentSelectedAcronym.id}`,
                        `${currentSelectedAcronym.acronym} — ${currentSelectedAcronym.fullName}`,
                        e,
                        "Copied full name to clipboard",
                        "Couldn't copy full name",
                      );
                    }}
                    className="h-9 w-9 sm:w-auto sm:pl-2.5 sm:pr-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200/90 bg-white text-xs font-bold text-slate-700 hover:border-[#adc2d2] hover:bg-slate-50 hover:text-[#2a4d69] dark:border-white/12 dark:bg-[#0b1118] dark:text-slate-200 dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] dark:hover:text-white transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                    title="Copy acronym and full name"
                    aria-label={`Copy ${currentSelectedAcronym.acronym} full name`}
                  >
                    <CopyStateIcon
                      copied={!!copiedStates[`text-${currentSelectedAcronym.id}`]}
                      size="h-4 w-4"
                      icon="copy"
                    />
                    <span className="hidden sm:inline">Copy text</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      handleCopyText(
                        `share-${currentSelectedAcronym.id}`,
                        buildShareUrl(currentSelectedAcronym.id),
                        e,
                        "Link copied to clipboard",
                      );
                    }}
                    className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200/90 bg-white text-slate-600 hover:border-[#adc2d2] hover:bg-slate-50 hover:text-[#2a4d69] dark:border-white/12 dark:bg-[#0b1118] dark:text-slate-200 dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] dark:hover:text-white transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                    title="Copy link"
                    aria-label={`Copy link to ${currentSelectedAcronym.acronym}`}
                  >
                    <CopyStateIcon
                      copied={!!copiedStates[`share-${currentSelectedAcronym.id}`]}
                      size="h-4 w-4"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => closeModal()}
                    className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200/90 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-white/12 dark:bg-[#0b1118] dark:text-slate-200 dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] dark:hover:text-white transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                    id="close-modal-x-btn"
                    aria-label="Close"
                  >
                    <X aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="border-y border-slate-100 dark:border-white/10 py-4 font-mono text-xs flex flex-wrap items-start gap-8">
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Established</span>
                  <span className="mt-1.5 inline-flex items-center gap-1 text-sm font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                    <Calendar aria-hidden="true" className="h-3.5 w-3.5 text-[#2a4d69] dark:text-[#81b29a] shrink-0" />
                    {currentSelectedAcronym.established || "N/A"}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Category</span>
                  <button
                    type="button"
                    onClick={() => handleFilterByCategoryFromModal(currentSelectedAcronym.category)}
                    title={`Filter directory by ${CATEGORY_META[currentSelectedAcronym.category].label}`}
                    className={`mt-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ring-1 transition-[opacity,transform] duration-150 hover:opacity-85 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-1 dark:focus-visible:ring-[#81b29a]/60 dark:focus-visible:ring-offset-[#15202b] ${CATEGORY_META[currentSelectedAcronym.category].badge}`}
                  >
                    {CATEGORY_META[currentSelectedAcronym.category].label}
                    <ChevronRight aria-hidden="true" className="h-3 w-3 opacity-75" />
                  </button>
                </div>
              </div>

              {/* Description */}
              <div>
                <h4 className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider font-mono">Overview</h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line text-pretty">
                  {currentSelectedAcronym.description}
                </p>
                {currentSelectedAcronym.website && (
                  <a
                    href={currentSelectedAcronym.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-md text-sm font-bold text-[#2a4d69] hover:text-[#1d354b] dark:text-[#8ab8dc] dark:hover:text-[#b2d3ec] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                    id="modal-website-link"
                  >
                    Official website
                    <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              {/* Mentioned Acronyms (Cross-References) */}
              {mentionedAcronyms.length > 0 && (
                <div className="border-t border-slate-100 dark:border-white/10 pt-5" id="modal-mentioned-section">
                  <h4 className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider font-mono">
                    Mentioned in this entry
                  </h4>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {mentionedAcronyms.map((refItem) => (
                      <button
                        key={refItem.id}
                        type="button"
                        onClick={() => handleSwitchModalEntry(refItem.id)}
                        className="group inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-slate-200/90 bg-[#fcfdfd] px-3 py-1.5 text-left transition-[background-color,border-color,transform] duration-150 hover:border-[#adc2d2] hover:bg-[#f0f4f8] dark:border-white/12 dark:bg-[#0b1118] dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                      >
                        <span className="font-display text-sm font-black tracking-tight text-[#2a4d69] dark:text-slate-100">
                          {refItem.acronym}
                        </span>
                        <span className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1 max-w-[200px] sm:max-w-[260px]">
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
            <div className="bg-[#f6f7f5] border-t border-slate-200/75 dark:bg-[#0e151d] dark:border-white/10 px-6 py-4 flex items-center justify-between gap-4 shrink-0">
              <a
                href={correctionUrlFor(currentSelectedAcronym.acronym, currentSelectedAcronym.fullName)}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded text-sm sm:text-xs font-bold text-slate-600 hover:text-slate-800 dark:text-slate-300 dark:hover:text-white underline underline-offset-2 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                id="modal-report-link"
              >
                Report a mistake
              </a>
              <button
                type="button"
                onClick={() => closeModal()}
                className="min-h-[38px] rounded-lg bg-[#2a4d69] px-6 py-2 text-sm sm:text-xs font-bold text-white hover:bg-[#1d354b] dark:bg-[#2a4d69] dark:hover:bg-[#355f80] transition-[background-color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-[#81b29a]/60 dark:focus-visible:ring-offset-[#0e151d]"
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
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 px-6 py-3 rounded-full shadow-lg text-sm font-medium flex items-center gap-2 animate-fade-in-up"
        >
          {toast.ok ? (
            <Check aria-hidden="true" className="h-4 w-4 text-emerald-400 dark:text-emerald-700" />
          ) : (
            <AlertCircle aria-hidden="true" className="h-4 w-4 text-amber-400 dark:text-amber-700" />
          )}
          {toast.message}
        </div>
      )}
    </>
  );
}
