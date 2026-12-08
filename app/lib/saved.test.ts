import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Acronym } from "./acronyms";
import {
  SAVED_CHANGE_EVENT,
  SAVED_STORAGE_KEY,
  clearSavedIds,
  filterSavedEntries,
  getSavedIdsServerSnapshot,
  getSavedIdsSnapshot,
  getSavedSet,
  isSavedId,
  setSavedIds,
  subscribeSaved,
  toggleSavedId,
} from "./saved";

class MemoryStorage implements Storage {
  private store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
  }

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}

interface MockWindow extends EventTarget {
  localStorage?: Storage;
}

function createMockWindow(storage?: Storage): MockWindow {
  const target = new EventTarget() as MockWindow;
  if (storage) {
    target.localStorage = storage;
  }
  return target;
}

function installBrowserEnv(storage: Storage = new MemoryStorage()): {
  win: MockWindow;
  storage: Storage;
} {
  const win = createMockWindow(storage);
  vi.stubGlobal("window", win);
  vi.stubGlobal("localStorage", storage);
  return { win, storage };
}

function makeEntry(id: string, acronym = id.toUpperCase()): Acronym {
  return {
    id,
    acronym,
    category: "public",
    fullName: `Full Name for ${acronym}`,
    description: `Description for ${acronym}.`,
  };
}

describe("saved acronyms store", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("SSR / missing storage safety", () => {
    it("works safely when window and localStorage are absent", () => {
      expect(getSavedIdsServerSnapshot()).toEqual([]);
      expect(getSavedIdsSnapshot()).toEqual([]);
      expect(Object.is(getSavedIdsServerSnapshot(), getSavedIdsServerSnapshot())).toBe(true);
      expect(Object.is(getSavedIdsSnapshot(), getSavedIdsServerSnapshot())).toBe(true);
      expect(isSavedId("jutc")).toBe(false);

      const unsubscribe = subscribeSaved(() => {});
      expect(() => unsubscribe()).not.toThrow();

      expect(() => setSavedIds(["jutc"])).not.toThrow();
      expect(toggleSavedId("jutc")).toBe(false);
      expect(() => clearSavedIds()).not.toThrow();
      expect(getSavedIdsSnapshot()).toEqual([]);
    });

    it("handles disabled localStorage that throws SecurityError or QuotaExceededError", () => {
      const brokenWindow = new EventTarget();
      Object.defineProperty(brokenWindow, "localStorage", {
        get() {
          throw new Error("SecurityError: storage disabled");
        },
      });
      vi.stubGlobal("window", brokenWindow);

      expect(getSavedIdsSnapshot()).toEqual([]);
      expect(isSavedId("jutc")).toBe(false);
      expect(() => setSavedIds(["jutc"])).not.toThrow();
      expect(toggleSavedId("jutc")).toBe(false);
      expect(() => clearSavedIds()).not.toThrow();

      const throwingStorage: Storage = {
        length: 0,
        clear: () => {
          throw new Error("QuotaExceededError");
        },
        getItem: () => {
          throw new Error("SecurityError");
        },
        key: () => null,
        removeItem: () => {
          throw new Error("SecurityError");
        },
        setItem: () => {
          throw new Error("QuotaExceededError");
        },
      };
      installBrowserEnv(throwingStorage);
      expect(getSavedIdsSnapshot()).toEqual([]);
      expect(() => setSavedIds(["jutc"])).not.toThrow();
      expect(toggleSavedId("jutc")).toBe(false);
      expect(() => clearSavedIds()).not.toThrow();
    });
  });

  describe("persistence, normalization, and deduplication", () => {
    it("persists normalized lowercase deduplicated IDs under SAVED_STORAGE_KEY", () => {
      const { storage } = installBrowserEnv();
      setSavedIds([" JUTC ", "nht", "jutc", "", "   ", "HEART_NSTA", "NHT"]);

      expect(storage.getItem(SAVED_STORAGE_KEY)).toBe('["jutc","nht","heart_nsta"]');
      expect(getSavedIdsSnapshot()).toEqual(["jutc", "nht", "heart_nsta"]);
      expect(isSavedId("jutc")).toBe(true);
      expect(isSavedId("JUTC")).toBe(true);
      expect(isSavedId(" heart_nsta ")).toBe(true);
      expect(isSavedId("boj")).toBe(false);
      expect(isSavedId("   ")).toBe(false);
    });

    it("toggles IDs cleanly and returns the new saved state", () => {
      installBrowserEnv();

      expect(toggleSavedId("JUTC")).toBe(true);
      expect(getSavedIdsSnapshot()).toEqual(["jutc"]);
      expect(toggleSavedId("nht")).toBe(true);
      expect(getSavedIdsSnapshot()).toEqual(["jutc", "nht"]);

      expect(toggleSavedId("jutc")).toBe(false);
      expect(getSavedIdsSnapshot()).toEqual(["nht"]);

      expect(toggleSavedId("   ")).toBe(false);
      expect(getSavedIdsSnapshot()).toEqual(["nht"]);
    });

    it("clears all saved IDs and removes the storage key", () => {
      const { storage } = installBrowserEnv();
      setSavedIds(["jutc", "nht"]);
      expect(getSavedIdsSnapshot()).toEqual(["jutc", "nht"]);

      clearSavedIds();
      expect(storage.getItem(SAVED_STORAGE_KEY)).toBeNull();
      expect(getSavedIdsSnapshot()).toEqual([]);
      expect(isSavedId("jutc")).toBe(false);
    });
  });

  describe("referential stability for useSyncExternalStore", () => {
    it("returns the exact same cached array reference while storage is unchanged", () => {
      installBrowserEnv();

      const emptyA = getSavedIdsSnapshot();
      const emptyB = getSavedIdsSnapshot();
      expect(Object.is(emptyA, emptyB)).toBe(true);

      setSavedIds(["jutc", "nht"]);
      const snap1 = getSavedIdsSnapshot();
      const snap2 = getSavedIdsSnapshot();
      expect(Object.is(snap1, snap2)).toBe(true);
      expect(Object.isFrozen(snap1)).toBe(true);

      // Semantically identical write keeps the same reference.
      setSavedIds(["JUTC", "nht", "jutc"]);
      const snap3 = getSavedIdsSnapshot();
      expect(Object.is(snap1, snap3)).toBe(true);

      // Actual change produces a new array reference.
      toggleSavedId("boj");
      const snap4 = getSavedIdsSnapshot();
      expect(Object.is(snap1, snap4)).toBe(false);
      expect(snap4).toEqual(["jutc", "nht", "boj"]);
      expect(Object.is(snap4, getSavedIdsSnapshot())).toBe(true);
    });

    it("updates snapshot cleanly when storage is mutated externally", () => {
      const { storage } = installBrowserEnv();
      setSavedIds(["jutc"]);
      const first = getSavedIdsSnapshot();

      storage.setItem(SAVED_STORAGE_KEY, '["boj","taj"]');
      const second = getSavedIdsSnapshot();
      expect(Object.is(first, second)).toBe(false);
      expect(second).toEqual(["boj", "taj"]);
      expect(Object.is(second, getSavedIdsSnapshot())).toBe(true);

      storage.clear();
      const third = getSavedIdsSnapshot();
      expect(third).toEqual([]);
      expect(Object.is(third, getSavedIdsServerSnapshot())).toBe(true);
    });
  });

  describe("corrupt JSON resilience", () => {
    it("recovers cleanly from malformed or non-array JSON in localStorage", () => {
      const { storage } = installBrowserEnv();

      for (const bad of ["{not-json", "null", "42", '{"jutc":true}', '"jutc"', ""]) {
        storage.setItem(SAVED_STORAGE_KEY, bad);
        const snap = getSavedIdsSnapshot();
        expect(snap).toEqual([]);
        expect(Object.is(snap, getSavedIdsSnapshot())).toBe(true);
      }

      // Mixed-type array keeps only valid normalized strings.
      storage.setItem(
        SAVED_STORAGE_KEY,
        JSON.stringify([null, 123, { id: "x" }, " JUTC ", "", "jutc", "PICA"]),
      );
      expect(getSavedIdsSnapshot()).toEqual(["jutc", "pica"]);
    });
  });

  describe("event subscriptions", () => {
    it("notifies listeners on same-tab mutations and matching storage events", () => {
      const { win } = installBrowserEnv();
      const listener = vi.fn();
      const unsubscribe = subscribeSaved(listener);

      toggleSavedId("jutc");
      expect(listener).toHaveBeenCalledTimes(1);

      setSavedIds(["jutc", "nht"]);
      expect(listener).toHaveBeenCalledTimes(2);

      clearSavedIds();
      expect(listener).toHaveBeenCalledTimes(3);

      // Same-tab custom event directly dispatched.
      win.dispatchEvent(new CustomEvent(SAVED_CHANGE_EVENT));
      expect(listener).toHaveBeenCalledTimes(4);

      // Cross-tab storage event for SAVED_STORAGE_KEY.
      const matchingStorageEvent = Object.assign(new Event("storage"), {
        key: SAVED_STORAGE_KEY,
      });
      win.dispatchEvent(matchingStorageEvent);
      expect(listener).toHaveBeenCalledTimes(5);

      // Cross-tab storage.clear() fires a storage event with key === null.
      const clearStorageEvent = Object.assign(new Event("storage"), { key: null });
      win.dispatchEvent(clearStorageEvent);
      expect(listener).toHaveBeenCalledTimes(6);

      // Unrelated storage key must not trigger listener.
      const unrelatedEvent = Object.assign(new Event("storage"), {
        key: "acronyms-theme",
      });
      win.dispatchEvent(unrelatedEvent);
      expect(listener).toHaveBeenCalledTimes(6);

      // Unsubscribe stops further notifications.
      unsubscribe();
      toggleSavedId("boj");
      win.dispatchEvent(matchingStorageEvent);
      expect(listener).toHaveBeenCalledTimes(6);
    });
  });

  describe("filterSavedEntries & getSavedSet", () => {
    it("filters entries preserving directory order and ignoring unknown IDs", () => {
      const entries = [makeEntry("boj"), makeEntry("jutc"), makeEntry("nht"), makeEntry("taj")];

      expect(filterSavedEntries(entries, ["TAJ", "jutc", "missing"])).toEqual([
        entries[1],
        entries[3],
      ]);
      expect(filterSavedEntries(entries, [])).toEqual([]);
      expect(filterSavedEntries([], ["jutc"])).toEqual([]);
    });

    it("builds a normalized Set from provided or current saved IDs", () => {
      installBrowserEnv();
      setSavedIds(["jutc", "nht"]);

      const currentSet = getSavedSet();
      expect(currentSet.has("jutc")).toBe(true);
      expect(currentSet.has("nht")).toBe(true);
      expect(currentSet.size).toBe(2);

      const customSet = getSavedSet([" PICA ", "pica", ""]);
      expect(Array.from(customSet)).toEqual(["pica"]);
    });
  });
});
