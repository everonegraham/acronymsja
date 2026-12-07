import { describe, it, expect } from "vitest";
import {
  buildShareText,
  computeDailyStats,
  computeStreak,
  formatCountdown,
  jamaicaDayKey,
  msUntilNextJamaicaDay,
  type DailyStatus,
} from "./daily";

describe("buildShareText", () => {
  const base = { dayKey: "2026-11-05", maxGuesses: 3, url: "https://acronymsja.com" };

  it("shows wrong guesses then the winning guess", () => {
    expect(buildShareText({ ...base, won: true, guessCount: 2 })).toBe(
      "Acronyms JA Daily · 5 Nov 2026\n\u{1F7E5}\u{1F7E9} 2/3\nhttps://acronymsja.com/games/daily",
    );
  });

  it("shows a first-guess win", () => {
    expect(buildShareText({ ...base, won: true, guessCount: 1 })).toContain("\n\u{1F7E9} 1/3\n");
  });

  it("shows a loss", () => {
    expect(buildShareText({ ...base, won: false, guessCount: 3 })).toContain(
      "\n\u{1F7E5}\u{1F7E5}\u{1F7E5} X/3\n",
    );
  });
});

describe("computeStreak", () => {
  const history = (days: Record<string, DailyStatus>) => (key: string) => days[key] ?? null;

  it("counts consecutive wins ending today", () => {
    expect(
      computeStreak(
        "2026-11-03",
        history({ "2026-11-03": "won", "2026-11-02": "won", "2026-11-01": "won" }),
      ),
    ).toBe(3);
  });

  it("stops at a gap", () => {
    expect(
      computeStreak("2026-11-03", history({ "2026-11-03": "won", "2026-11-01": "won" })),
    ).toBe(1);
  });

  it("is zero after a loss today", () => {
    expect(
      computeStreak("2026-11-03", history({ "2026-11-03": "lost", "2026-11-02": "won" })),
    ).toBe(0);
  });

  it("keeps yesterday's streak while today is unfinished", () => {
    expect(
      computeStreak("2026-11-03", history({ "2026-11-03": "playing", "2026-11-02": "won" })),
    ).toBe(1);
    expect(computeStreak("2026-11-03", history({ "2026-11-02": "won" }))).toBe(1);
  });

  it("crosses month boundaries", () => {
    expect(
      computeStreak("2026-11-01", history({ "2026-11-01": "won", "2026-10-31": "won" })),
    ).toBe(2);
  });
});

describe("msUntilNextJamaicaDay", () => {
  it("returns exact milliseconds until 05:00:00 UTC (midnight Jamaica time)", () => {
    expect(msUntilNextJamaicaDay(new Date("2026-11-01T04:59:59.000Z"))).toBe(1000);
    expect(msUntilNextJamaicaDay(new Date("2026-11-01T04:59:59.999Z"))).toBe(1);
    expect(msUntilNextJamaicaDay(new Date("2026-11-01T05:00:00.000Z"))).toBe(86_400_000);
    expect(msUntilNextJamaicaDay(new Date("2026-11-01T05:00:00.001Z"))).toBe(86_399_999);
    expect(msUntilNextJamaicaDay(new Date("2026-07-15T17:00:00.000Z"))).toBe(12 * 3_600_000);
  });

  it("lands cleanly on the next Jamaica day across year and leap boundaries", () => {
    for (const iso of [
      "2026-12-31T23:30:00.000Z",
      "2028-02-28T10:15:30.500Z",
      "2026-03-08T06:00:00.000Z",
    ]) {
      const now = new Date(iso);
      const ms = msUntilNextJamaicaDay(now);
      expect(ms).toBeGreaterThan(0);
      expect(ms).toBeLessThanOrEqual(86_400_000);
      const justBefore = new Date(now.getTime() + ms - 1);
      const exactNext = new Date(now.getTime() + ms);
      expect(jamaicaDayKey(justBefore)).toBe(jamaicaDayKey(now));
      expect(jamaicaDayKey(exactNext)).not.toBe(jamaicaDayKey(now));
    }
  });
});

describe("formatCountdown", () => {
  it("formats zero-padded HH:MM:SS and rounds partial seconds up", () => {
    expect(formatCountdown(0)).toBe("00:00:00");
    expect(formatCountdown(-5000)).toBe("00:00:00");
    expect(formatCountdown(Number.NaN)).toBe("00:00:00");
    expect(formatCountdown(1)).toBe("00:00:01");
    expect(formatCountdown(1000)).toBe("00:00:01");
    expect(formatCountdown(1001)).toBe("00:00:02");
    expect(formatCountdown(59_000)).toBe("00:00:59");
    expect(formatCountdown(60_000)).toBe("00:01:00");
    expect(formatCountdown(3_661_000)).toBe("01:01:01");
    expect(formatCountdown(86_399_000)).toBe("23:59:59");
    expect(formatCountdown(86_400_000)).toBe("24:00:00");
  });
});

describe("computeDailyStats", () => {
  it("returns zeros for an empty history", () => {
    expect(computeDailyStats("2026-11-05", {})).toEqual({
      played: 0,
      won: 0,
      winRate: 0,
      currentStreak: 0,
      bestStreak: 0,
      distribution: [0, 0, 0],
    });
  });

  it("ignores in-progress days and malformed keys while computing stats", () => {
    const stats = computeDailyStats("2026-11-05", {
      "2026-11-05": { status: "playing", guessCount: 1 },
      "2026-11-04": { status: "won", guessCount: 2 },
      "2026-11-03": { status: "won", guessCount: 1 },
      "2026-11-02": { status: "lost", guessCount: 3 },
      "not-a-date": { status: "won", guessCount: 1 },
      "2026-02-31": { status: "won", guessCount: 1 },
    });
    expect(stats).toEqual({
      played: 3,
      won: 2,
      winRate: 67,
      currentStreak: 2,
      bestStreak: 2,
      distribution: [1, 1, 0],
    });
  });

  it("tracks historical bestStreak independently of a broken or shorter currentStreak", () => {
    const stats = computeDailyStats("2026-11-06", {
      "2026-10-30": { status: "won", guessCount: 1 },
      "2026-10-31": { status: "won", guessCount: 2 },
      "2026-11-01": { status: "won", guessCount: 3 },
      "2026-11-02": { status: "won", guessCount: 2 },
      "2026-11-03": { status: "lost", guessCount: 3 },
      "2026-11-05": { status: "won", guessCount: 1 },
      "2026-11-06": { status: "won", guessCount: 3 },
    });
    expect(stats).toEqual({
      played: 7,
      won: 6,
      winRate: 86,
      currentStreak: 2,
      bestStreak: 4,
      distribution: [2, 2, 2],
    });
  });

  it("clamps out-of-range guess counts into the 1..3 distribution buckets", () => {
    const stats = computeDailyStats("2026-11-03", {
      "2026-11-01": { status: "won", guessCount: 0 },
      "2026-11-02": { status: "won", guessCount: 5 },
      "2026-11-03": { status: "won", guessCount: 2 },
    });
    expect(stats.distribution).toEqual([1, 1, 1]);
  });
});
