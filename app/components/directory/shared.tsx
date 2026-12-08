"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Check, Copy, Link as LinkIcon } from "lucide-react";
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  type Acronym,
  type Category,
} from "../../lib/acronyms";
import { fuzzySuggestions, matchTier, queryTokens } from "../../lib/search";

// Short uppercase acronym-like aliases eligible for cross-reference detection
// (e.g. HEART, KSAC, MOAF), skipping multi-word names and normal prose words.
const SHORT_UPPERCASE_ALIAS_RE = /^[A-Z0-9/&-]{2,8}$/;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function parseCategoriesParam(raw: string | null): Set<Category> {
  if (!raw) return new Set();
  const valid = raw
    .split(",")
    .map((c) => c.trim())
    .filter((c): c is Category => c in CATEGORY_META);
  return new Set(valid);
}

export function parseSavedParam(params: URLSearchParams): boolean {
  const saved = params.get("saved");
  if (saved === "1" || saved === "true") return true;
  const cat = params.get("cat");
  if (!cat) return false;
  return cat
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .includes("saved");
}

export function setsEqual<T>(a: Set<T>, b: Set<T>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
}

// Build a clean share URL for a specific entry — never forwarding inbound
// tracking parameters (?utm_*, ?fbclid=, etc.) or active directory filters.
export function buildShareUrl(id: string): string {
  const shareObj = new URL(window.location.pathname, window.location.origin);
  shareObj.searchParams.set("id", id);
  return shareObj.toString();
}

// Update only the specified directory query parameters while preserving any
// other parameters currently in the address bar (e.g. ?id= when filtering).
export function buildNextUrl(updates: {
  q?: string | null;
  cat?: Set<Category> | null;
  saved?: boolean;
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
  if ("saved" in updates) {
    if (updates.saved) params.set("saved", "1");
    else params.delete("saved");
  }
  if ("id" in updates) {
    if (updates.id) params.set("id", updates.id);
    else params.delete("id");
  }
  const qs = params.toString();
  return qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
}

// Filter by saved list, category, and search query, then sort by match tier and chosen sort order.
export function filterAndSortAcronyms(
  acronyms: Acronym[],
  searchTerm: string,
  sortBy: string,
  activeCategories: Set<Category>,
  savedSet?: Set<string> | null,
): Acronym[] {
  const query = searchTerm.trim();
  let result = [...acronyms];

  if (savedSet) {
    result = result.filter((a) => savedSet.has(a.id.toLowerCase()));
  }

  if (activeCategories.size > 0) {
    result = result.filter((a) => activeCategories.has(a.category));
  }

  const tiers = new Map<string, number>();
  if (query !== "") {
    result = result.filter((a) => {
      const tier = matchTier(a, query);
      if (tier === null) return false;
      tiers.set(a.id, tier);
      return true;
    });
  }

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
        const ya = a.established
          ? parseInt(a.established, 10)
          : sortBy === "est-asc"
            ? Infinity
            : -Infinity;
        const yb = b.established
          ? parseInt(b.established, 10)
          : sortBy === "est-asc"
            ? Infinity
            : -Infinity;
        if (ya !== yb) return sortBy === "est-asc" ? ya - yb : yb - ya;
        return a.acronym.localeCompare(b.acronym);
      }
      default:
        return 0;
    }
  };

  result.sort((a, b) => {
    if (query !== "") {
      const tier = (tiers.get(a.id) ?? 4) - (tiers.get(b.id) ?? 4);
      if (tier !== 0) return tier;
    }
    return bySort(a, b);
  });

  return result;
}

// Fuzzy "Did you mean?" suggestions when a 3+ character search yields no hits.
// Prefers the active filtered pool, falling back to the full directory list.
export function computeSuggestions(
  acronyms: Acronym[],
  activeCategories: Set<Category>,
  searchTerm: string,
  matchCount: number,
  savedSet?: Set<string> | null,
): Acronym[] {
  const trimmed = searchTerm.trim();
  if (matchCount > 0 || trimmed.length < 3) return [];
  const restricted = Boolean(savedSet || activeCategories.size > 0);
  const pool = restricted
    ? acronyms.filter(
        (a) =>
          (!savedSet || savedSet.has(a.id.toLowerCase())) &&
          (activeCategories.size === 0 || activeCategories.has(a.category)),
      )
    : acronyms;
  const inPool = fuzzySuggestions(pool, trimmed, 4);
  if (inPool.length > 0 || !restricted) return inPool;
  return fuzzySuggestions(acronyms, trimmed, 4);
}

// Map each starting letter present in the current list to its first matching index.
export function computeLetterFirstIndex(items: Acronym[]): Map<string, number> {
  const map = new Map<string, number>();
  items.forEach((item, idx) => {
    const letter = item.acronym[0]?.toUpperCase();
    if (letter && !map.has(letter)) {
      map.set(letter, idx);
    }
  });
  return map;
}

// Count of entries per category, for the filter chip labels.
export function computeCategoryCounts(acronyms: Acronym[]): Record<Category, number> {
  const counts = {} as Record<Category, number>;
  for (const cat of CATEGORY_ORDER) counts[cat] = 0;
  for (const a of acronyms) counts[a.category]++;
  return counts;
}

// Return the first alias that matches the active search query, so cards can
// show why an entry matched when the visitor searched by an alternate name.
export function firstMatchingAlias(
  aliases: string[] | undefined,
  query: string,
): string | null {
  if (!aliases || aliases.length === 0) return null;
  const tokens = queryTokens(query);
  if (tokens.length === 0) return null;
  const joined = tokens.join("");
  return (
    aliases.find((alias) => {
      const normalized = alias.toLowerCase().replace(/['’.]/g, "");
      const compactAlias = alias.toLowerCase().replace(/[^a-z0-9]/g, "");
      return (
        compactAlias.includes(joined) ||
        tokens.every((t) => normalized.includes(t))
      );
    }) ?? null
  );
}

// Find other entries whose exact acronym or short uppercase alias appears as a
// whole word inside the given entry's description (excluding self, deduplicated).
export function findMentionedAcronyms(
  selected: Acronym,
  allAcronyms: Acronym[],
): Acronym[] {
  const desc = selected.description;
  const seen = new Set<string>();
  const matches: Acronym[] = [];
  for (const other of allAcronyms) {
    if (other.id === selected.id || seen.has(other.id)) continue;
    const upper = other.acronym.toUpperCase();
    let matched = false;
    if (upper.length >= 2) {
      const upperPattern = new RegExp(`\\b${escapeRegExp(upper)}\\b`);
      matched =
        upperPattern.test(desc) ||
        (other.acronym !== upper &&
          new RegExp(`\\b${escapeRegExp(other.acronym)}\\b`).test(desc));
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
}

// Wrap every occurrence of each search word inside `text` in a <mark> so hits are
// visually highlighted. Words contain only letters and digits, so they are safe
// inside a regular expression. Longer words go first so they win over shorter ones.
export function highlightMatch(text: string, query: string): React.ReactNode {
  const tokens = queryTokens(query);
  if (tokens.length === 0) return text;
  const pattern = [...tokens].sort((a, b) => b.length - a.length).join("|");
  const wanted = new Set(tokens);
  const parts = text.split(new RegExp(`(${pattern})`, "gi"));
  return parts.map((part, i) =>
    wanted.has(part.toLowerCase()) ? (
      <mark
        key={i}
        className="rounded-sm bg-[#fdf0a8] text-inherit dark:bg-amber-400/30 dark:text-amber-100"
      >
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
export function CopyStateIcon({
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
    <span
      aria-hidden="true"
      className={`relative inline-flex ${size} items-center justify-center shrink-0`}
    >
      {icon === "copy" ? (
        <Copy className={`${base} ${copied ? hidden : shown}`} />
      ) : (
        <LinkIcon className={`${base} ${copied ? hidden : shown}`} />
      )}
      <Check
        className={`${base} text-emerald-600 dark:text-emerald-400 ${copied ? shown : hidden}`}
      />
    </span>
  );
}

export function useCopyToast() {
  const [copiedStates, setCopiedStates] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<{ message: string; ok: boolean } | null>(
    null,
  );
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copiedTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>(
    {},
  );

  useEffect(() => {
    const copyTimersMap = copiedTimers.current;
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      Object.values(copyTimersMap).forEach(clearTimeout);
    };
  }, []);

  const showToast = useCallback((message: string, ok: boolean) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ message, ok });
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }, []);

  // Copy text to clipboard, reporting success only once the browser confirms it.
  const handleCopyText = useCallback(
    async (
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
    },
    [showToast],
  );

  return { toast, showToast, copiedStates, handleCopyText };
}

export function DirectoryToast({
  toast,
}: {
  toast: { message: string; ok: boolean };
}) {
  return (
    <div
      role="status"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 px-6 py-3 rounded-full shadow-lg text-sm font-medium flex items-center gap-2 animate-fade-in-up"
    >
      {toast.ok ? (
        <Check
          aria-hidden="true"
          className="h-4 w-4 text-emerald-400 dark:text-emerald-700"
        />
      ) : (
        <AlertCircle
          aria-hidden="true"
          className="h-4 w-4 text-amber-400 dark:text-amber-700"
        />
      )}
      {toast.message}
    </div>
  );
}
