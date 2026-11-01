import { describe, it, expect } from "vitest";
import { acronymsData, type Acronym } from "./acronyms";
import {
  CYCLE_DAYS,
  dayKeyFromNumber,
  dayNumber,
  getDailyPool,
  jamaicaDayKey,
  pickDailyEntry,
} from "./daily";

const pool = getDailyPool(acronymsData);
const START = dayNumber("2026-11-01");

const fake = (id: string): Acronym => ({
  id,
  acronym: id.toUpperCase(),
  category: "public",
  fullName: `Full name of ${id}`,
  description: "A body that does something useful.",
});

describe("jamaicaDayKey", () => {
  it("rolls over at midnight Jamaica time (05:00 UTC), not UTC or local time", () => {
    expect(jamaicaDayKey(new Date("2026-11-01T04:59:00Z"))).toBe("2026-10-31");
    expect(jamaicaDayKey(new Date("2026-11-01T05:00:00Z"))).toBe("2026-11-01");
  });
});

describe("dayKeyFromNumber", () => {
  it("is the inverse of dayNumber", () => {
    expect(dayKeyFromNumber(dayNumber("2026-03-01"))).toBe("2026-03-01");
  });
});

describe("getDailyPool", () => {
  it("excludes satirical entries", () => {
    expect(pool.some((a) => a.category === "other")).toBe(false);
  });

  it("excludes entries whose clue gives away the answer", () => {
    const ids = pool.map((a) => a.acronym);
    expect(ids).not.toContain("BOJ");
    expect(ids).not.toContain("IC");
    expect(ids).not.toContain("AAJ");
  });

  it("does not treat an ordinary lowercase word as the acronym", () => {
    const entry = { ...fake("path"), acronym: "PATH", description: "A path out of poverty." };
    expect(getDailyPool([entry])).toHaveLength(1);
  });
});

describe("pickDailyEntry", () => {
  it("returns the same answer for the same day", () => {
    expect(pickDailyEntry("2026-11-05", pool).id).toBe(pickDailyEntry("2026-11-05", pool).id);
  });

  it("gives the same answer regardless of pool order", () => {
    const reversed = [...pool].reverse();
    expect(pickDailyEntry("2026-11-05", reversed).id).toBe(pickDailyEntry("2026-11-05", pool).id);
  });

  it("never repeats an entry inside a cycle", () => {
    const first = Math.ceil(START / CYCLE_DAYS) * CYCLE_DAYS;
    const ids = Array.from({ length: CYCLE_DAYS }, (_, i) =>
      pickDailyEntry(dayKeyFromNumber(first + i), pool).id,
    );
    expect(new Set(ids).size).toBe(CYCLE_DAYS);
  });

  it("keeps almost every answer when an entry is added", () => {
    const grown = [...pool, fake("zz_test_entry")];
    let changed = 0;
    for (let i = 0; i < 365; i++) {
      const key = dayKeyFromNumber(START + i);
      if (pickDailyEntry(key, pool).id !== pickDailyEntry(key, grown).id) changed++;
    }
    expect(changed).toBeLessThanOrEqual(20);
  });

  it("does not walk through the data file in order", () => {
    const index = new Map(pool.map((a, i) => [a.id, i]));
    let sequential = 0;
    for (let i = 1; i < 365; i++) {
      const today = index.get(pickDailyEntry(dayKeyFromNumber(START + i), pool).id)!;
      const yesterday = index.get(pickDailyEntry(dayKeyFromNumber(START + i - 1), pool).id)!;
      if (today - yesterday === 1) sequential++;
    }
    expect(sequential).toBeLessThanOrEqual(15);
  });

  it("still returns an answer when the pool is smaller than a cycle", () => {
    const tiny = [fake("aaa"), fake("bbb")];
    for (let i = 0; i < CYCLE_DAYS; i++) {
      expect(["aaa", "bbb"]).toContain(pickDailyEntry(dayKeyFromNumber(START + i), tiny).id);
    }
  });

  it("throws on an empty pool", () => {
    expect(() => pickDailyEntry("2026-11-05", [])).toThrow("Daily pool is empty");
  });

  it("has a real pool larger than one cycle", () => {
    expect(pool.length).toBeGreaterThan(CYCLE_DAYS);
  });
});
