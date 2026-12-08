"use client";

import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
  useSyncExternalStore,
} from "react";
import {
  acronymsData as defaultAcronyms,
  type Acronym,
  type Category,
} from "../lib/acronyms";
import {
  clearSavedIds,
  filterSavedEntries,
  getSavedIdsServerSnapshot,
  getSavedIdsSnapshot,
  getSavedSet,
  isSavedId,
  subscribeSaved,
  toggleSavedId,
} from "../lib/saved";
import { missQueryToLog } from "../lib/search";
import AcronymCard from "./directory/AcronymCard";
import AcronymModal from "./directory/AcronymModal";
import AlphabetBar from "./directory/AlphabetBar";
import DirectoryToolbar from "./directory/DirectoryToolbar";
import EmptyState from "./directory/EmptyState";
import RegistryStatusBar from "./directory/RegistryStatusBar";
import {
  buildNextUrl,
  computeCategoryCounts,
  computeLetterFirstIndex,
  computeSuggestions,
  DirectoryToast,
  filterAndSortAcronyms,
  parseCategoriesParam,
  parseSavedParam,
  setsEqual,
  useCopyToast,
} from "./directory/shared";

declare global {
  interface Window {
    // Set by the Umami script in layout.tsx. Missing when blocked or not configured.
    umami?: { track: (event: string, data?: Record<string, string>) => void };
  }
}

export default function Directory() {
  // Static directory data — available at build time so it renders on the server.
  const acronyms = defaultAcronyms;
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [sortBy, setSortBy] = useState<string>("acronym-asc");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [activeCategories, setActiveCategories] = useState<Set<Category>>(new Set());
  const [savedOnly, setSavedOnly] = useState<boolean>(false);
  const [selectedId, setSelectedId] = useState<string>("");
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [showCategoryHelp, setShowCategoryHelp] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);

  const didHydrate = useRef<boolean>(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const loggedMisses = useRef<Set<string>>(new Set());
  const { toast, showToast, copiedStates, handleCopyText } = useCopyToast();

  const savedIds = useSyncExternalStore(
    subscribeSaved,
    getSavedIdsSnapshot,
    getSavedIdsServerSnapshot,
  );
  const savedSet = useMemo(() => getSavedSet(savedIds), [savedIds]);
  const savedEntries = useMemo(
    () => filterSavedEntries(acronyms, savedIds),
    [acronyms, savedIds],
  );
  const playableSavedCount = useMemo(
    () => savedEntries.filter((entry) => entry.category !== "other").length,
    [savedEntries],
  );

  const toggleCategory = (cat: Category) => {
    setActiveCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const handleToggleSaved = useCallback(
    (item: Acronym, e: React.MouseEvent) => {
      e.stopPropagation();
      const wasSaved = isSavedId(item.id);
      const nowSaved = toggleSavedId(item.id);
      if (nowSaved === wasSaved) {
        showToast("Couldn't update saved list", false);
        return;
      }
      showToast(nowSaved ? `Saved ${item.acronym}` : `Removed ${item.acronym}`, true);
    },
    [showToast],
  );

  const handleClearSaved = useCallback(() => {
    clearSavedIds();
    showToast("Cleared saved acronyms", true);
  }, [showToast]);

  // Move keyboard focus to the card at `index` (clamped to the rendered range).
  const focusCard = (index: number) => {
    const cards = gridRef.current?.querySelectorAll<HTMLElement>("[data-card-index]");
    if (!cards || cards.length === 0) return;
    cards[Math.max(0, Math.min(index, cards.length - 1))]?.focus();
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

  // Global "/" shortcut focuses the search box unless typing in a field or modal is open.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || isModalOpen) return;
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

  // Deep link hydration: read ?q=, ?cat=, ?saved=, and ?id= on first client load.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qParam = params.get("q");
    const parsedCats = parseCategoriesParam(params.get("cat"));
    const isSavedFilter = parseSavedParam(params);
    const idParam = params.get("id");

    /* eslint-disable react-hooks/set-state-in-effect */
    if (qParam) setSearchTerm(qParam);
    if (parsedCats.size > 0) setActiveCategories(parsedCats);
    if (isSavedFilter) setSavedOnly(true);
    if (idParam && defaultAcronyms.some((a) => a.id === idParam)) {
      setSelectedId(idParam);
      setIsModalOpen(true);
    }
    didHydrate.current = true;
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // Sync active ?q=, ?cat=, and ?saved= filters into the URL while preserving ?id=.
  useEffect(() => {
    if (!hydrated || !didHydrate.current) return;
    const nextUrl = buildNextUrl({ q: searchTerm, cat: activeCategories, saved: savedOnly });
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(window.history.state, "", nextUrl);
    }
  }, [hydrated, searchTerm, activeCategories, savedOnly]);

  // Close the modal and drop ?id= from the URL while preserving active filters.
  const closeModal = useCallback(() => {
    if (window.history.state?.acronymModal) {
      window.history.back();
    } else {
      window.history.replaceState(window.history.state, "", buildNextUrl({ id: null }));
      setIsModalOpen(false);
    }
  }, []);

  // Keep modal and filter state in sync with browser Back/Forward navigation.
  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const qParam = params.get("q") ?? "";
      const nextCats = parseCategoriesParam(params.get("cat"));
      const nextSaved = parseSavedParam(params);
      const idParam = params.get("id");

      setSearchTerm((prev) => (prev === qParam ? prev : qParam));
      setActiveCategories((prev) => (setsEqual(prev, nextCats) ? prev : nextCats));
      setSavedOnly((prev) => (prev === nextSaved ? prev : nextSaved));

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

  const currentSelectedAcronym = useMemo(
    () => acronyms.find((a) => a.id === selectedId) || null,
    [acronyms, selectedId],
  );

  const activeSavedSet = savedOnly ? savedSet : null;

  const filteredAndSortedAcronyms = useMemo(
    () =>
      filterAndSortAcronyms(
        acronyms,
        searchTerm,
        sortBy,
        activeCategories,
        activeSavedSet,
      ),
    [acronyms, searchTerm, sortBy, activeCategories, activeSavedSet],
  );

  const suggestions = useMemo(
    () =>
      computeSuggestions(
        acronyms,
        activeCategories,
        searchTerm,
        filteredAndSortedAcronyms.length,
        activeSavedSet,
      ),
    [acronyms, activeCategories, filteredAndSortedAcronyms.length, searchTerm, activeSavedSet],
  );

  const showAlphaJump =
    (sortBy === "acronym-asc" || sortBy === "acronym-desc") &&
    filteredAndSortedAcronyms.length > 12;

  const letterFirstIndex = useMemo(
    () => computeLetterFirstIndex(filteredAndSortedAcronyms),
    [filteredAndSortedAcronyms],
  );

  const categoryCounts = useMemo(() => computeCategoryCounts(acronyms), [acronyms]);

  const handleJumpToLetter = (letter: string) => {
    const idx = letterFirstIndex.get(letter);
    if (idx === undefined) return;
    const targetItem = filteredAndSortedAcronyms[idx];
    if (!targetItem) return;
    const cardEl = document.getElementById(`acronym-card-${targetItem.id}`);
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    cardEl?.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "center" });
    cardEl?.querySelector<HTMLElement>("[data-card-index]")?.focus({ preventScroll: true });
  };

  // Record a search with no results once the visitor pauses (skipped when filtered).
  useEffect(() => {
    if (filteredAndSortedAcronyms.length > 0 || activeCategories.size > 0 || savedOnly) {
      return;
    }
    const query = missQueryToLog(searchTerm);
    if (!query || loggedMisses.current.has(query)) return;
    const timer = setTimeout(() => {
      loggedMisses.current.add(query);
      window.umami?.track("search-miss", { query });
    }, 1500);
    return () => clearTimeout(timer);
  }, [filteredAndSortedAcronyms, activeCategories, savedOnly, searchTerm]);

  const handleSelectCard = (id: string) => {
    setSelectedId(id);
    setIsModalOpen(true);
    const nextUrl = buildNextUrl({ q: searchTerm, cat: activeCategories, saved: savedOnly, id });
    window.history.pushState({ acronymModal: true }, "", nextUrl);
  };

  // Apply a "Did you mean?" suggestion and open its detail modal in one click.
  const handleSelectSuggestion = (item: Acronym) => {
    const nextCategories =
      activeCategories.size > 0 && !activeCategories.has(item.category)
        ? new Set<Category>()
        : activeCategories;
    const nextSaved = savedOnly && savedSet.has(item.id.toLowerCase());
    setSearchTerm(item.acronym);
    if (nextCategories !== activeCategories) setActiveCategories(nextCategories);
    if (nextSaved !== savedOnly) setSavedOnly(nextSaved);
    const baseUrl = buildNextUrl({
      q: item.acronym,
      cat: nextCategories,
      saved: nextSaved,
      id: null,
    });
    window.history.replaceState(window.history.state, "", baseUrl);
    const modalUrl = buildNextUrl({
      q: item.acronym,
      cat: nextCategories,
      saved: nextSaved,
      id: item.id,
    });
    window.history.pushState({ acronymModal: true }, "", modalUrl);
    setSelectedId(item.id);
    setIsModalOpen(true);
  };

  // Switch the open modal directly to a cross-referenced entry using replaceState.
  const handleSwitchModalEntry = (id: string) => {
    setSelectedId(id);
    window.history.replaceState(window.history.state, "", buildNextUrl({ id }));
  };

  // Filter by the open entry's category and close the modal without racing history.back().
  const handleFilterByCategoryFromModal = (cat: Category) => {
    const nextCategories = new Set<Category>([cat]);
    setActiveCategories(nextCategories);
    setSavedOnly(false);
    setSearchTerm("");
    setIsModalOpen(false);
    const nextUrl = buildNextUrl({ q: "", cat: nextCategories, saved: false, id: null });
    window.history.replaceState({}, "", nextUrl);
  };

  const resetAllFilters = () => {
    setSearchTerm("");
    setActiveCategories(new Set());
    setSavedOnly(false);
  };

  const hasActiveFilter = Boolean(searchTerm.trim() || activeCategories.size > 0 || savedOnly);

  return (
    <>
      <DirectoryToolbar
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        onSearchArrowDown={() => focusCard(0)}
        searchInputRef={searchInputRef}
        sortBy={sortBy}
        onSortChange={setSortBy}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        activeCategories={activeCategories}
        savedOnly={savedOnly}
        savedCount={savedEntries.length}
        onClearCategories={() => {
          setActiveCategories(new Set());
          setSavedOnly(false);
        }}
        onToggleSavedOnly={() => setSavedOnly((prev) => !prev)}
        onToggleCategory={toggleCategory}
        totalCount={acronyms.length}
        categoryCounts={categoryCounts}
        showCategoryHelp={showCategoryHelp}
      />

      <div className="w-full flex flex-col gap-4" id="registry-layout-row">
        <RegistryStatusBar
          count={filteredAndSortedAcronyms.length}
          hasActiveFilter={hasActiveFilter}
          showClearButton={Boolean(searchTerm || activeCategories.size > 0 || savedOnly)}
          showCategoryHelp={showCategoryHelp}
          savedOnly={savedOnly}
          savedCount={savedEntries.length}
          playableSavedCount={playableSavedCount}
          onToggleCategoryHelp={() => setShowCategoryHelp((prev) => !prev)}
          onClearFilters={resetAllFilters}
          onClearSaved={handleClearSaved}
        />

        {showAlphaJump && (
          <AlphabetBar
            letterFirstIndex={letterFirstIndex}
            onJumpToLetter={handleJumpToLetter}
          />
        )}

        {filteredAndSortedAcronyms.length === 0 ? (
          <EmptyState
            searchTerm={searchTerm}
            hasCategoryFilter={activeCategories.size > 0}
            savedOnly={savedOnly}
            savedCount={savedEntries.length}
            suggestions={suggestions}
            onSelectSuggestion={handleSelectSuggestion}
            onResetFilters={resetAllFilters}
          />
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
            {filteredAndSortedAcronyms.map((item, idx) => (
              <AcronymCard
                key={item.id}
                item={item}
                index={idx}
                viewMode={viewMode}
                searchTerm={searchTerm}
                isSelected={item.id === selectedId}
                isCopied={copiedStates[item.id] || false}
                isSaved={savedSet.has(item.id.toLowerCase())}
                onSelect={handleSelectCard}
                onKeyDown={handleCardKeyDown}
                onCopyText={handleCopyText}
                onToggleSaved={handleToggleSaved}
              />
            ))}
          </div>
        )}
      </div>

      {isModalOpen && currentSelectedAcronym && (
        <AcronymModal
          acronym={currentSelectedAcronym}
          allAcronyms={acronyms}
          searchTerm={searchTerm}
          copiedStates={copiedStates}
          isSaved={savedSet.has(currentSelectedAcronym.id.toLowerCase())}
          onClose={closeModal}
          onCopyText={handleCopyText}
          onToggleSaved={handleToggleSaved}
          onShowToast={showToast}
          onSwitchEntry={handleSwitchModalEntry}
          onFilterByCategory={handleFilterByCategoryFromModal}
        />
      )}

      {toast && <DirectoryToast toast={toast} />}
    </>
  );
}
