import { describe, it, expect } from "vitest";
import { acronymsData, type Acronym } from "./acronyms";
import {
  fuzzySuggestions,
  matchTier,
  missQueryToLog,
  proposeUrlFor,
  queryTokens,
} from "./search";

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

  it("matches aliases across tiers", () => {
    const e = entry({
      acronym: "COJ",
      fullName: "Companies Office of Jamaica",
      description: "Administers corporate filings.",
      aliases: ["ORC", "Office of the Registrar of Companies"],
    });
    expect(matchTier(e, "ORC")).toBe(0);
    expect(matchTier(e, "or")).toBe(2);
    expect(matchTier(e, "companies registrar")).toBe(3);
    expect(matchTier(e, "orc filings")).toBe(4);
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

  it("finds organisations by their known aliases", () => {
    expect(hits("GSAT")).toContain("PEP");
    expect(hits("JNCB")).toContain("NCB");
    expect(hits("JMMB Group")).toContain("JMMB");
    expect(hits("HEART Trust")).toContain("HEART/NSTA");
    expect(hits("CDA")).toContain("CPFSA");
  });

  it("finds newly added everyday Jamaican entries and their aliases", () => {
    expect(hits("JIS")).toContain("JIS");
    expect(hits("KSAMC")).toContain("KSAMC");
    expect(hits("MOAF")).toContain("MAFM");
    expect(hits("Champs")).toContain("ISSA");
    expect(hits("KSAC")).toContain("KSAMC");
  });

  it("finds organisations by everyday colloquial Jamaican search terms", () => {
    const topMatch = (query: string) =>
      acronymsData.filter((a) => matchTier(a, query) === 0).map((a) => a.acronym);

    expect(topMatch("tax office")).toEqual(["TAJ"]);
    expect(topMatch("passport office")).toEqual(["PICA"]);
    expect(topMatch("light company")).toEqual(["JPS"]);
    expect(topMatch("water commission")).toEqual(["NWC"]);
    expect(topMatch("housing trust")).toEqual(["NHT"]);
    expect(topMatch("police")).toEqual(["JCF"]);
    expect(topMatch("constabulary")).toEqual(["JCF"]);
    expect(topMatch("customs")).toEqual(["JCA"]);
    expect(topMatch("Jamaica House")).toEqual(["OPM"]);
    expect(topMatch("birth certificate")).toEqual(["RGD"]);
    expect(topMatch("examination depot")).toEqual(["ITA"]);
    expect(topMatch("UC Hospital")).toEqual(["UHWI"]);
  });

  it("finds organisations by legacy names and private-sector brand aliases", () => {
    const topMatch = (query: string) =>
      acronymsData.filter((a) => matchTier(a, query) === 0).map((a) => a.acronym);

    expect(topMatch("JNBS")).toEqual(["JN"]);
    expect(topMatch("VM")).toEqual(["VMBS"]);
    expect(topMatch("VM Group")).toEqual(["VMBS"]);
    expect(topMatch("LIME")).toEqual(["C&W"]);
    expect(topMatch("Flow")).toEqual(["C&W"]);
    expect(topMatch("TOJ")).toEqual(["C&W"]);
    expect(topMatch("COK")).toEqual(["C&WJCU"]);
    expect(topMatch("Scotiabank")).toEqual(["BNS"]);
    expect(topMatch("Red Stripe")).toEqual(["D&G"]);
    expect(topMatch("Cash Pot")).toEqual(["SVL"]);
    expect(topMatch("Best Dressed Chicken")).toEqual(["JBG"]);
    expect(topMatch("Carib Cement")).toEqual(["CCCL"]);
    expect(topMatch("Highway 2000")).toEqual(["TJH"]);
    expect(topMatch("JBC")).toEqual(["TVJ"]);
    expect(topMatch("CAST")).toEqual(["UTech"]);
    expect(topMatch("JAMAL")).toEqual(["JFLL"]);
    expect(topMatch("OCG")).toEqual(["IC"]);
    expect(topMatch("NRCA")).toEqual(["NEPA"]);
    expect(topMatch("NIBJ")).toEqual(["DBJ"]);
    expect(topMatch("JMA")).toEqual(["JMEA"]);
    expect(topMatch("NIRA")).toEqual(["NIDS"]);
    expect(topMatch("MCGES")).toEqual(["MCES"]);
    expect(topMatch("JADEP")).toEqual(["NHF"]);
    expect(topMatch("Common Entrance")).toEqual(["PEP"]);
  });
});

describe("fuzzySuggestions", () => {
  const suggest = (query: string, limit?: number) =>
    fuzzySuggestions(acronymsData, query, limit).map((a) => a.acronym);

  it("suggests close acronym typos including missing letters and adjacent swaps", () => {
    expect(suggest("INDCOM")).toContain("INDECOM");
    expect(suggest("ODPM")).toContain("ODPEM");
    expect(suggest("STTAIN")).toContain("STATIN");
    expect(suggest("NTH")).toContain("NHT");
  });

  it("suggests entries for single-word typos in full names", () => {
    expect(suggest("housng")).toContain("NHT");
    expect(suggest("constablary")).toContain("JCF");
  });

  it("returns empty results for short queries, gibberish, and zero limit", () => {
    expect(suggest("a")).toEqual([]);
    expect(suggest("xy")).toEqual([]);
    expect(suggest("zzzzzzzz")).toEqual([]);
    expect(suggest("INDCOM", 0)).toEqual([]);
  });

  it("excludes entries that already match normally", () => {
    expect(suggest("NHT")).not.toContain("NHT");
    expect(suggest("STATIN")).not.toContain("STATIN");
  });

  it("ranks acronym and alias typos ahead of full-name word typos and honours limit", () => {
    const sample: Acronym[] = [
      entry({
        id: "word_hit",
        acronym: "XYZ",
        fullName: "Alpha Housing Board",
        description: "Test.",
      }),
      entry({
        id: "acro_hit",
        acronym: "HOUSGN",
        fullName: "Something Unrelated",
        description: "Test.",
      }),
      entry({
        id: "alias_hit",
        acronym: "ZZZ",
        fullName: "Unrelated Name",
        aliases: ["HOUSING"],
        description: "Test.",
      }),
    ];
    const ranked = fuzzySuggestions(sample, "housng", 2).map((a) => a.id);
    expect(ranked).toHaveLength(2);
    // Both acronym/alias matches (kind 0, distance 1) rank ahead of fullName word hit (kind 1),
    // and tie-break by shortest length delta / alphabetical acronym.
    expect(ranked).toEqual(["acro_hit", "alias_hit"]);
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

  it("prefills Google Forms with usp=pp_url when an entry field is given", () => {
    const gform = "https://docs.google.com/forms/d/e/1FAIpQLTest/viewform";
    expect(proposeUrlFor("jis", gform, "entry.12345")).toBe(
      `${gform}?usp=pp_url&entry.12345=JIS`,
    );
    expect(proposeUrlFor("jis", gform, null)).toBe(gform);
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
