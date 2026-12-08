import { describe, it, expect } from "vitest";
import { acronymsData, factualAcronyms, type Acronym } from "./acronyms";
import {
  DEFAULT_ROUND_LENGTH,
  shuffle,
  isPlayableEntry,
  filterPlayableEntries,
  countDistinctPlayableEntries,
  buildQuizRound,
  buildQuizRoundFromEntries,
  buildGuessRound,
  buildGuessRoundFromEntries,
  scoreBlurb,
} from "./games";

const makeEntry = (over: Partial<Acronym> & Pick<Acronym, "id" | "acronym" | "fullName">): Acronym => ({
  category: "public",
  description: `Description for ${over.acronym}.`,
  ...over,
});

describe("shuffle", () => {
  it("returns a new array with the same elements and leaves input untouched", () => {
    const input = [1, 2, 3, 4, 5, 6];
    const snapshot = [...input];
    const out = shuffle(input);

    expect(out).not.toBe(input);
    expect(input).toEqual(snapshot);
    expect([...out].sort((a, b) => a - b)).toEqual(snapshot);
  });

  it("handles empty and single-item arrays", () => {
    expect(shuffle([])).toEqual([]);
    expect(shuffle(["only"])).toEqual(["only"]);
  });
});

describe("scoreBlurb", () => {
  it("guards against zero or negative totals", () => {
    expect(scoreBlurb(0, 0)).toBe("Plenty more to discover in the directory.");
    expect(scoreBlurb(5, 0)).toBe("Plenty more to discover in the directory.");
    expect(scoreBlurb(0, -1)).toBe("Plenty more to discover in the directory.");
  });

  it("returns the expected copy across score bands", () => {
    expect(scoreBlurb(10, 10)).toBe("Perfect score — you really know your acronyms!");
    expect(scoreBlurb(9, 10)).toBe("Nicely done. You know your way around.");
    expect(scoreBlurb(7, 10)).toBe("Nicely done. You know your way around.");
    expect(scoreBlurb(6, 10)).toBe(
      "Not bad — a little more browsing and you'll have these down.",
    );
    expect(scoreBlurb(4, 10)).toBe(
      "Not bad — a little more browsing and you'll have these down.",
    );
    expect(scoreBlurb(3, 10)).toBe("Plenty more to discover in the directory.");
    expect(scoreBlurb(0, 10)).toBe("Plenty more to discover in the directory.");
  });

  it("does not report a near-perfect score on large rounds as perfect", () => {
    expect(scoreBlurb(199, 200)).toBe("Nicely done. You know your way around.");
  });
});

describe("buildQuizRound", () => {
  it("returns an empty array for empty pools or non-positive counts", () => {
    expect(buildQuizRound([], 10)).toEqual([]);
    expect(buildQuizRound(factualAcronyms, 0)).toEqual([]);
    expect(buildQuizRound(factualAcronyms, -5)).toEqual([]);
  });

  it("gives every factual acronym 4 unique options with exactly 1 correct answer", () => {
    const distinctAcronymCount = new Set(
      factualAcronyms.map((a) => a.acronym.toUpperCase()),
    ).size;

    const questions = buildQuizRound(factualAcronyms, factualAcronyms.length);
    expect(questions).toHaveLength(distinctAcronymCount);

    for (const q of questions) {
      expect(q.id, q.acronym).toBeTruthy();
      expect(q.options, q.acronym).toHaveLength(4);
      const correctOptions = q.options.filter((o) => o.correct);
      expect(correctOptions, q.acronym).toHaveLength(1);
      expect(correctOptions[0].label, q.acronym).toBe(q.fullName);

      const labels = q.options.map((o) => o.label);
      expect(new Set(labels).size, q.acronym).toBe(4);
      const keys = q.options.map((o) => o.key);
      expect(new Set(keys).size, q.acronym).toBe(4);
    }
  });

  it("sets QuizQuestion.id from the matching target entry", () => {
    const byId = new Map(factualAcronyms.map((a) => [a.id, a]));
    const questions = buildQuizRound(factualAcronyms, factualAcronyms.length);
    for (const q of questions) {
      const entry = byId.get(q.id);
      expect(entry, q.id).toBeDefined();
      expect(entry!.acronym).toBe(q.acronym);
      expect(entry!.fullName).toBe(q.fullName);
    }
  });

  it("supports category-filtered rounds with a full vocabPool and scales small pools", () => {
    const privatePool = factualAcronyms.filter((a) => a.category === "private");
    const privateIds = new Set(privatePool.map((a) => a.id));
    const round = buildQuizRound(privatePool, 10, factualAcronyms);
    expect(round).toHaveLength(Math.min(10, privatePool.length));
    for (const q of round) {
      expect(privateIds.has(q.id), q.id).toBe(true);
      expect(q.options, q.acronym).toHaveLength(4);
      expect(q.options.filter((o) => o.correct)).toHaveLength(1);
    }

    // Even a tiny filtered subset (smaller than ROUND_LENGTH) scales to its unique size
    // and still produces 4 distinct options using vocabPool.
    const tinySubset = privatePool.slice(0, 3);
    const tinyRound = buildQuizRound(tinySubset, 10, factualAcronyms);
    expect(tinyRound).toHaveLength(3);
    for (const q of tinyRound) {
      expect(tinySubset.some((a) => a.id === q.id)).toBe(true);
      expect(q.options, q.acronym).toHaveLength(4);
      expect(new Set(q.options.map((o) => o.label)).size).toBe(4);
    }
  });

  it("never includes duplicate acronyms in the same round", () => {
    const questions = buildQuizRound(factualAcronyms, factualAcronyms.length);
    const seen = questions.map((q) => q.acronym.toUpperCase());
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.filter((a) => a === "JCC")).toHaveLength(1);

    // Also verify when two entries share an acronym with different casing.
    const dupPool = [
      makeEntry({ id: "jcc_1", acronym: "JCC", fullName: "Jamaica Chamber of Commerce" }),
      makeEntry({ id: "jcc_2", acronym: "jcc", fullName: "Jamaica Council of Churches" }),
      makeEntry({ id: "nwa", acronym: "NWA", fullName: "National Works Agency" }),
      makeEntry({ id: "boj", acronym: "BOJ", fullName: "Bank of Jamaica" }),
      makeEntry({ id: "nht", acronym: "NHT", fullName: "National Housing Trust" }),
    ];
    const round = buildQuizRound(dupPool, 10);
    expect(round).toHaveLength(4);
    const jccQuestion = round.find((q) => q.acronym.toUpperCase() === "JCC");
    expect(jccQuestion).toBeDefined();
    // The other JCC's real name must never show up as a wrong distractor.
    const otherJccName =
      jccQuestion!.fullName === "Jamaica Chamber of Commerce"
        ? "Jamaica Council of Churches"
        : "Jamaica Chamber of Commerce";
    expect(jccQuestion!.options.map((o) => o.label)).not.toContain(otherJccName);
  });

  it("builds acronym-preserving distractors for JMMB", () => {
    const questions = buildQuizRound(factualAcronyms, factualAcronyms.length);
    const jmmb = questions.find((q) => q.acronym === "JMMB");
    expect(jmmb).toBeDefined();
    expect(jmmb!.fullName).toBe("Jamaica Money Market Brokers");
    expect(jmmb!.options).toHaveLength(4);

    for (const option of jmmb!.options) {
      const words = option.label.split(/\s+/);
      expect(words, option.label).toHaveLength(4);
      const initials = words.map((w) => w[0].toUpperCase()).join("");
      expect(initials, option.label).toBe("JMMB");
    }
  });
});

describe("buildGuessRound", () => {
  it("returns an empty array for empty pools or non-positive counts", () => {
    expect(buildGuessRound([], 10)).toEqual([]);
    expect(buildGuessRound(factualAcronyms, 0)).toEqual([]);
    expect(buildGuessRound(factualAcronyms, -2)).toEqual([]);
  });

  it("produces valid, sorted letter blanks and leaves at least 1 letter visible for all factual entries", () => {
    const distinctAcronymCount = new Set(
      factualAcronyms.map((a) => a.acronym.toUpperCase()),
    ).size;

    const rounds = buildGuessRound(factualAcronyms, factualAcronyms.length);
    expect(rounds).toHaveLength(distinctAcronymCount);

    for (const { entry, blanks } of rounds) {
      const letterPositions = [...entry.acronym]
        .map((c, i) => (/[a-z]/i.test(c) ? i : -1))
        .filter((i) => i >= 0);

      const expectedBlankCount = letterPositions.length <= 3 ? 1 : 2;
      expect(blanks.length, entry.acronym).toBe(expectedBlankCount);
      expect(letterPositions.length - blanks.length, entry.acronym).toBeGreaterThanOrEqual(1);

      // Unique, strictly ascending indices pointing strictly to ASCII letters.
      expect(new Set(blanks).size, entry.acronym).toBe(blanks.length);
      expect([...blanks].sort((a, b) => a - b), entry.acronym).toEqual(blanks);
      for (const idx of blanks) {
        expect(idx, entry.acronym).toBeGreaterThanOrEqual(0);
        expect(idx, entry.acronym).toBeLessThan(entry.acronym.length);
        expect(entry.acronym[idx], `${entry.acronym}[${idx}]`).toMatch(/[A-Za-z]/);
      }
    }

    // Punctuation such as '/' in HEART/NSTA is never blanked.
    const heart = rounds.find((r) => r.entry.acronym === "HEART/NSTA");
    expect(heart).toBeDefined();
    expect(heart!.blanks).not.toContain(5);
  });

  it("never includes duplicate acronyms in the same round", () => {
    const rounds = buildGuessRound(factualAcronyms, factualAcronyms.length);
    const seen = rounds.map((r) => r.entry.acronym.toUpperCase());
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.filter((a) => a === "JCC")).toHaveLength(1);
  });

  it("prefers a blank mask whose visible pattern uniquely identifies the acronym across the pool", () => {
    const collidingPool = [
      makeEntry({ id: "nwa", acronym: "NWA", fullName: "National Works Agency" }),
      makeEntry({ id: "nla", acronym: "NLA", fullName: "National Land Agency" }),
      makeEntry({ id: "nwc", acronym: "NWC", fullName: "National Water Commission" }),
    ];

    // Across many runs, NWA must always pick [0] ("_WA"), never [1] ("N_A") or [2] ("NW_").
    for (let i = 0; i < 20; i++) {
      const round = buildGuessRound(collidingPool, 3);
      const nwa = round.find((r) => r.entry.acronym === "NWA");
      expect(nwa?.blanks).toEqual([0]);
    }

    // Duplicate acronym entries in the pool (e.g. both JCCs) should not make an
    // otherwise unique mask look non-unique.
    const dupPool = [
      makeEntry({ id: "jcc_1", acronym: "JCC", fullName: "Jamaica Chamber of Commerce" }),
      makeEntry({ id: "jcc_2", acronym: "JCC", fullName: "Jamaica Council of Churches" }),
      makeEntry({ id: "juc", acronym: "JUC", fullName: "Jamaica Union Conference" }),
      makeEntry({ id: "jca", acronym: "JCA", fullName: "Jamaica Customs Agency" }),
    ];
    for (let i = 0; i < 20; i++) {
      const round = buildGuessRound(dupPool, 4);
      const jcc = round.find((r) => r.entry.acronym === "JCC");
      expect(jcc?.blanks).toEqual([0]);
    }
  });

  it("falls back cleanly to a valid mask when no mask is uniquely identifying", () => {
    const ambiguousPool = [
      makeEntry({ id: "jca", acronym: "JCA", fullName: "Jamaica Customs Agency" }),
      makeEntry({ id: "aca", acronym: "ACA", fullName: "Alpha Customs Agency" }),
      makeEntry({ id: "jaa", acronym: "JAA", fullName: "Jamaica Alpha Agency" }),
      makeEntry({ id: "jcb", acronym: "JCB", fullName: "Jamaica Customs Board" }),
    ];

    const round = buildGuessRound(ambiguousPool, 4);
    const jca = round.find((r) => r.entry.acronym === "JCA");
    expect(jca).toBeDefined();
    expect(jca!.blanks).toHaveLength(1);
    expect([0, 1, 2]).toContain(jca!.blanks[0]);
  });

  it("scales cleanly when passed a smaller category-filtered subset", () => {
    const privateSubset = factualAcronyms.filter((a) => a.category === "private").slice(0, 4);
    const round = buildGuessRound(privateSubset, 10);
    expect(round).toHaveLength(4);
    for (const { entry, blanks } of round) {
      expect(entry.category).toBe("private");
      expect(blanks.length).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("playable entry helpers", () => {
  it("excludes satire entries (category === 'other') such as CANDO and IRIE", () => {
    const satireEntries = acronymsData.filter((a) => a.category === "other");
    expect(satireEntries.length).toBeGreaterThanOrEqual(2);
    expect(satireEntries.map((a) => a.acronym)).toEqual(
      expect.arrayContaining(["CANDO", "IRIE"]),
    );

    for (const s of satireEntries) {
      expect(isPlayableEntry(s)).toBe(false);
    }

    const filtered = filterPlayableEntries(acronymsData);
    expect(filtered.every((a) => a.category !== "other")).toBe(true);
    expect(filtered.length).toBe(factualAcronyms.length);
    expect(countDistinctPlayableEntries(satireEntries)).toBe(0);
  });
});

describe("buildQuizRoundFromEntries", () => {
  const satireEntries = acronymsData.filter((a) => a.category === "other");
  const satireNames = new Set(satireEntries.map((a) => a.fullName));
  const satireIds = new Set(satireEntries.map((a) => a.id));

  // Helper that picks N factual entries with guaranteed distinct uppercase acronyms.
  const pickUniqueFactual = (n: number): Acronym[] => {
    const out: Acronym[] = [];
    const seen = new Set<string>();
    for (const entry of factualAcronyms) {
      const key = entry.acronym.toUpperCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(entry);
      if (out.length >= n) break;
    }
    return out;
  };

  it("handles subset size 0 and non-positive counts", () => {
    expect(buildQuizRoundFromEntries([], factualAcronyms)).toEqual([]);
    expect(buildQuizRoundFromEntries(pickUniqueFactual(3), factualAcronyms, 0)).toEqual([]);
    expect(buildQuizRoundFromEntries(pickUniqueFactual(3), factualAcronyms, -4)).toEqual([]);
    expect(buildQuizRoundFromEntries(pickUniqueFactual(3), factualAcronyms, Number.NaN)).toEqual([]);
  });

  it("handles subset size 1 by pulling 3 distinct wrong distractors from fullPool", () => {
    const saved = pickUniqueFactual(1);
    const round = buildQuizRoundFromEntries(saved, factualAcronyms);

    expect(round).toHaveLength(1);
    const q = round[0];
    expect(q.id).toBe(saved[0].id);
    expect(q.acronym).toBe(saved[0].acronym);
    expect(q.fullName).toBe(saved[0].fullName);
    expect(q.options).toHaveLength(4);
    expect(q.options.filter((o) => o.correct)).toHaveLength(1);
    expect(q.options.find((o) => o.correct)?.label).toBe(saved[0].fullName);
    expect(new Set(q.options.map((o) => o.label)).size).toBe(4);
    expect(new Set(q.options.map((o) => o.key)).size).toBe(4);
  });

  it("handles subset size 3 with no duplicate distractors and all saved entries tested", () => {
    const saved = pickUniqueFactual(3);
    const savedIds = new Set(saved.map((a) => a.id));
    const round = buildQuizRoundFromEntries(saved, factualAcronyms);

    expect(round).toHaveLength(3);
    expect(new Set(round.map((q) => q.id))).toEqual(savedIds);
    for (const q of round) {
      expect(q.options, q.acronym).toHaveLength(4);
      expect(q.options.filter((o) => o.correct), q.acronym).toHaveLength(1);
      expect(new Set(q.options.map((o) => o.label)).size, q.acronym).toBe(4);
      const wrongLabels = q.options.filter((o) => !o.correct).map((o) => o.label);
      expect(wrongLabels, q.acronym).not.toContain(q.fullName);
    }
  });

  it("handles subset size 10 by returning all 10 entries", () => {
    const saved = pickUniqueFactual(10);
    const savedIds = new Set(saved.map((a) => a.id));
    const round = buildQuizRoundFromEntries(saved, factualAcronyms);

    expect(round).toHaveLength(10);
    expect(new Set(round.map((q) => q.id))).toEqual(savedIds);
    for (const q of round) {
      expect(q.options, q.acronym).toHaveLength(4);
      expect(new Set(q.options.map((o) => o.label)).size, q.acronym).toBe(4);
    }
  });

  it("handles subset size >10 by capping at default round length (10) or explicit count", () => {
    const saved = pickUniqueFactual(18);
    const savedIds = new Set(saved.map((a) => a.id));

    const defaultRound = buildQuizRoundFromEntries(saved, factualAcronyms);
    expect(defaultRound).toHaveLength(DEFAULT_ROUND_LENGTH);
    expect(new Set(defaultRound.map((q) => q.acronym.toUpperCase())).size).toBe(
      DEFAULT_ROUND_LENGTH,
    );
    for (const q of defaultRound) {
      expect(savedIds.has(q.id), q.id).toBe(true);
      expect(q.options, q.acronym).toHaveLength(4);
      expect(new Set(q.options.map((o) => o.label)).size, q.acronym).toBe(4);
    }

    const customRound = buildQuizRoundFromEntries(saved, factualAcronyms, 14);
    expect(customRound).toHaveLength(14);
    for (const q of customRound) {
      expect(savedIds.has(q.id), q.id).toBe(true);
    }
  });

  it("always excludes satire entries (CANDO, IRIE) from targets and distractors", () => {
    // Only satire saved -> empty round.
    expect(buildQuizRoundFromEntries(satireEntries, acronymsData)).toEqual([]);

    // Mixed saved list + full acronymsData (including satire) as fullPool.
    const factualThree = pickUniqueFactual(3);
    const mixedSaved = [...factualThree, ...satireEntries];
    const round = buildQuizRoundFromEntries(mixedSaved, acronymsData);

    expect(round).toHaveLength(3);
    for (const q of round) {
      expect(satireIds.has(q.id), q.id).toBe(false);
      expect(q.options, q.acronym).toHaveLength(4);
      for (const option of q.options) {
        expect(satireNames.has(option.label), option.label).toBe(false);
      }
    }

    // Even direct buildQuizRound calls strip satire if passed acronymsData.
    const fullRound = buildQuizRound(acronymsData, acronymsData.length, acronymsData);
    expect(fullRound.some((q) => satireIds.has(q.id))).toBe(false);
  });

  it("deduplicates colliding acronyms in saved entries without using the sibling as a distractor", () => {
    const bothJccs = factualAcronyms.filter((a) => a.acronym.toUpperCase() === "JCC");
    expect(bothJccs).toHaveLength(2);
    const round = buildQuizRoundFromEntries(bothJccs, factualAcronyms);
    expect(round).toHaveLength(1);

    const otherName = bothJccs.find((j) => j.id !== round[0].id)!.fullName;
    expect(round[0].options.map((o) => o.label)).not.toContain(otherName);
    expect(new Set(round[0].options.map((o) => o.label)).size).toBe(4);
  });
});

describe("buildGuessRoundFromEntries", () => {
  const satireEntries = acronymsData.filter((a) => a.category === "other");
  const satireIds = new Set(satireEntries.map((a) => a.id));

  const pickUniqueFactual = (n: number): Acronym[] => {
    const out: Acronym[] = [];
    const seen = new Set<string>();
    for (const entry of factualAcronyms) {
      const key = entry.acronym.toUpperCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(entry);
      if (out.length >= n) break;
    }
    return out;
  };

  it("handles subset size 0 and non-positive counts", () => {
    expect(buildGuessRoundFromEntries([])).toEqual([]);
    expect(buildGuessRoundFromEntries(pickUniqueFactual(3), 0)).toEqual([]);
    expect(buildGuessRoundFromEntries(pickUniqueFactual(3), -3)).toEqual([]);
    expect(buildGuessRoundFromEntries(pickUniqueFactual(3), Number.NaN)).toEqual([]);
  });

  it("handles subset sizes 1, 3, 10, and >10 cleanly", () => {
    for (const [size, expected] of [
      [1, 1],
      [3, 3],
      [10, 10],
      [16, DEFAULT_ROUND_LENGTH],
    ] as const) {
      const saved = pickUniqueFactual(size);
      const savedIds = new Set(saved.map((a) => a.id));
      const rounds = buildGuessRoundFromEntries(saved);

      expect(rounds, `size ${size}`).toHaveLength(expected);
      const seenAcronyms = new Set<string>();
      for (const { entry, blanks } of rounds) {
        expect(savedIds.has(entry.id), entry.id).toBe(true);
        expect(entry.category).not.toBe("other");
        expect(seenAcronyms.has(entry.acronym.toUpperCase())).toBe(false);
        seenAcronyms.add(entry.acronym.toUpperCase());
        expect(blanks.length, entry.acronym).toBeGreaterThanOrEqual(1);
        expect([...blanks].sort((a, b) => a - b)).toEqual(blanks);
      }
    }

    // Explicit count overrides default cap.
    const savedLarge = pickUniqueFactual(15);
    expect(buildGuessRoundFromEntries(savedLarge, 12)).toHaveLength(12);
  });

  it("always excludes satire entries (CANDO, IRIE)", () => {
    expect(buildGuessRoundFromEntries(satireEntries)).toEqual([]);

    const mixedSaved = [...pickUniqueFactual(3), ...satireEntries];
    const rounds = buildGuessRoundFromEntries(mixedSaved);
    expect(rounds).toHaveLength(3);
    expect(rounds.some((r) => satireIds.has(r.entry.id))).toBe(false);

    // Direct buildGuessRound also strips satire if passed acronymsData.
    const fullRounds = buildGuessRound(acronymsData, acronymsData.length);
    expect(fullRounds.some((r) => satireIds.has(r.entry.id))).toBe(false);
  });

  it("keeps blank masks unique against an optional fullPool reference", () => {
    const nwa = makeEntry({ id: "nwa", acronym: "NWA", fullName: "National Works Agency" });
    const fullPool = [
      nwa,
      makeEntry({ id: "nla", acronym: "NLA", fullName: "National Land Agency" }),
      makeEntry({ id: "nwc", acronym: "NWC", fullName: "National Water Commission" }),
    ];

    // Even when NWA is the sole saved entry, passing fullPool ensures "_WA" ([0])
    // is chosen instead of ambiguous "N_A" or "NW_".
    for (let i = 0; i < 20; i++) {
      const rounds = buildGuessRoundFromEntries([nwa], 10, fullPool);
      expect(rounds).toHaveLength(1);
      expect(rounds[0].blanks).toEqual([0]);
    }
  });
});
