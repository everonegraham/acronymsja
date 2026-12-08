import type { Acronym } from "./acronyms";

export const SAVED_STORAGE_KEY = "acronyms-saved-v1";
export const SAVED_CHANGE_EVENT = "acronyms-saved-change";

// Module-level frozen empty array so SSR and empty-storage snapshots always
// share the same reference (required by React 19 useSyncExternalStore).
const EMPTY_SAVED_IDS: readonly string[] = Object.freeze([]);

let cachedRaw: string | null = null;
let cachedSnapshot: readonly string[] = EMPTY_SAVED_IDS;

function normalizeId(id: string): string {
  return id.trim().toLowerCase();
}

function normalizeIds(ids: readonly unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of ids) {
    if (typeof item !== "string") continue;
    const normalized = normalizeId(item);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    out.push(normalized);
  }
  return out;
}

function arraysEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function getStorage(): Storage | null {
  try {
    const candidate =
      typeof window !== "undefined" && window.localStorage
        ? window.localStorage
        : typeof globalThis !== "undefined" && "localStorage" in globalThis
          ? globalThis.localStorage
          : null;
    if (
      !candidate ||
      typeof candidate.getItem !== "function" ||
      typeof candidate.setItem !== "function" ||
      typeof candidate.removeItem !== "function"
    ) {
      return null;
    }
    return candidate;
  } catch {
    return null;
  }
}

function readRawStorage(): string | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    return storage.getItem(SAVED_STORAGE_KEY);
  } catch {
    return null;
  }
}

function parseSavedIds(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return normalizeIds(parsed);
  } catch {
    return [];
  }
}

function dispatchSavedChange(): void {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") {
    return;
  }
  const event =
    typeof CustomEvent === "function"
      ? new CustomEvent(SAVED_CHANGE_EVENT)
      : new Event(SAVED_CHANGE_EVENT);
  window.dispatchEvent(event);
}

function updateCache(raw: string | null, ids: readonly string[]): readonly string[] {
  if (ids.length === 0) {
    cachedRaw = raw;
    cachedSnapshot = EMPTY_SAVED_IDS;
    return cachedSnapshot;
  }
  if (arraysEqual(ids, cachedSnapshot)) {
    cachedRaw = raw;
    return cachedSnapshot;
  }
  cachedRaw = raw;
  cachedSnapshot = Object.freeze([...ids]);
  return cachedSnapshot;
}

// Subscribe to cross-tab localStorage updates for SAVED_STORAGE_KEY (including
// full storage clear where event.key === null) and same-tab mutations.
export function subscribeSaved(listener: () => void): () => void {
  if (
    typeof window === "undefined" ||
    typeof window.addEventListener !== "function" ||
    typeof window.removeEventListener !== "function"
  ) {
    return () => {};
  }

  const handleStorage = (event: Event) => {
    const key = "key" in event ? (event as StorageEvent).key : undefined;
    if (key === SAVED_STORAGE_KEY || key === null) {
      listener();
    }
  };

  const handleLocalChange = () => {
    listener();
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(SAVED_CHANGE_EVENT, handleLocalChange);

  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(SAVED_CHANGE_EVENT, handleLocalChange);
  };
}

// Referentially stable snapshot of saved lowercase acronym IDs for
// React 19 useSyncExternalStore. Safe when storage is absent, disabled, or corrupt.
export function getSavedIdsSnapshot(): readonly string[] {
  const raw = readRawStorage();
  if (raw === null) {
    cachedRaw = null;
    cachedSnapshot = EMPTY_SAVED_IDS;
    return EMPTY_SAVED_IDS;
  }
  if (raw === cachedRaw) {
    return cachedSnapshot;
  }
  return updateCache(raw, parseSavedIds(raw));
}

// Constant empty snapshot used during SSR and initial hydration.
export function getSavedIdsServerSnapshot(): readonly string[] {
  return EMPTY_SAVED_IDS;
}

// Convenience helper for O(1) membership lookups against a snapshot or custom list.
export function getSavedSet(savedIds: readonly string[] = getSavedIdsSnapshot()): Set<string> {
  return new Set(normalizeIds(savedIds));
}

export function isSavedId(id: string): boolean {
  const normalized = normalizeId(id);
  if (!normalized) return false;
  return getSavedIdsSnapshot().includes(normalized);
}

// Persist a normalized, deduplicated list of saved IDs and notify listeners.
export function setSavedIds(ids: readonly string[]): void {
  const storage = getStorage();
  if (!storage) return;
  const normalized = normalizeIds(ids);
  const serialized = JSON.stringify(normalized);
  try {
    storage.setItem(SAVED_STORAGE_KEY, serialized);
  } catch {
    return;
  }
  updateCache(serialized, normalized);
  dispatchSavedChange();
}

// Toggle an acronym ID in the saved list. Returns true if the ID is saved after
// the operation, or false if removed (or if storage could not be written).
export function toggleSavedId(id: string): boolean {
  const normalized = normalizeId(id);
  if (!normalized) return false;

  const current = getSavedIdsSnapshot();
  const exists = current.includes(normalized);
  const next = exists
    ? current.filter((item) => item !== normalized)
    : [...current, normalized];

  setSavedIds(next);
  return isSavedId(normalized);
}

// Remove all saved acronym IDs from storage and notify listeners.
export function clearSavedIds(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(SAVED_STORAGE_KEY);
  } catch {
    return;
  }
  cachedRaw = null;
  cachedSnapshot = EMPTY_SAVED_IDS;
  dispatchSavedChange();
}

// Filter directory entries down to those matching savedIds, preserving the input order.
export function filterSavedEntries(
  entries: readonly Acronym[],
  savedIds: readonly string[],
): Acronym[] {
  if (entries.length === 0 || savedIds.length === 0) return [];
  const savedSet = getSavedSet(savedIds);
  if (savedSet.size === 0) return [];
  return entries.filter((entry) => savedSet.has(normalizeId(entry.id)));
}
