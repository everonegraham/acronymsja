import { describe, it, expect } from "vitest";
import { buildShareText, computeStreak, type DailyStatus } from "./daily";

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
