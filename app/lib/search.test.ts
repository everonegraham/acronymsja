import { describe, it, expect } from "vitest";
import { acronymsData, type Acronym } from "./acronyms";
import { matchTier, missQueryToLog, proposeUrlFor, queryTokens } from "./search";

const entry = (over: Partial<Acronym>): Acronym => ({
  id: "x",
  acronym: "NHT",
  category: "public",
  fullName: "National Housing Trust",
  description: "Provides housing finance to contributors.",
  ...over,
});

const hits = (query: string) =>
  acronymsData.filter((a) => matchTier(a, query) !== null).map((a) => a.acronym);

describe("queryTokens", () => {
  it("splits on punctuation and removes dots", () => {
    expect(queryTokens("HEART/NSTA")).toEqual(["heart", "nsta"]);
    expect(queryTokens("N.H.T.")).toEqual(["nht"]);
    expect(queryTokens("  (  ")).toEqual([]);
  });
});

describe("matchTier", () => {
  it("ranks acronym hits above name hits above description hits", () => {
    const e = entry({});
    expect(matchTier(e, "nht")).toBe(0);
    expect(matchTier(e, "nh")).toBe(1);
    expect(matchTier(e, "ht")).toBe(2);
    expect(matchTier(e, "housing trust")).toBe(3);
    expect(matchTier(e, "finance")).toBe(4);
    expect(matchTier(e, "zebra")).toBeNull();
  });

  it("matches words in any order", () => {
    expect(matchTier(entry({}), "trust housing")).toBe(3);
  });

  it("returns null for a query with no letters or digits", () => {
    expect(matchTier(entry({}), "(")).toBeNull();
  });
});

describe("real directory searches", () => {
  it("finds dotted acronyms", () => {
    expect(hits("N.H.T")).toContain("NHT");
  });

  it("finds a name when small words are left out", () => {
    expect(hits("ministry health")).toContain("MOHW");
  });

  it("finds HEART/NSTA however it is typed", () => {
    expect(hits("heart nsta")).toContain("HEART/NSTA");
    expect(hits("heartnsta")).toContain("HEART/NSTA");
    expect(hits("HEART/NSTA")).toContain("HEART/NSTA");
  });

  it("finds both JCC organisations", () => {
    expect(hits("JCC").filter((a) => a === "JCC")).toHaveLength(2);
  });
});

describe("proposeUrlFor", () => {
  const base = "https://github.com/o/r/issues/new?template=new-acronym.yml";

  it("fills in the acronym field for an acronym-like query", () => {
    expect(proposeUrlFor(" xyz ", base)).toBe(`${base}&acronym=XYZ`);
  });

  it("encodes special characters", () => {
    expect(proposeUrlFor("a&b", base)).toBe(`${base}&acronym=A%26B`);
  });

  it("leaves the URL alone for a phrase", () => {
    expect(proposeUrlFor("housing for students", base)).toBe(base);
  });
});

describe("missQueryToLog", () => {
  it("normalizes ordinary queries", () => {
    expect(missQueryToLog("  XYZ  ")).toBe("xyz");
    expect(missQueryToLog("Jamaica   Fire")).toBe("jamaica fire");
  });

  it("skips queries too short or too long to be useful", () => {
    expect(missQueryToLog("x")).toBeNull();
    expect(missQueryToLog("a".repeat(31))).toBeNull();
    expect(missQueryToLog("one two three four")).toBeNull();
  });

  it("skips likely personal details", () => {
    expect(missQueryToLog("someone@example.com")).toBeNull();
    expect(missQueryToLog("876 555 0100")).toBeNull();
  });
});
