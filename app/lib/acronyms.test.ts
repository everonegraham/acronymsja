import { describe, it, expect } from "vitest";
import { acronymsData, factualAcronyms, CATEGORY_META, type Acronym } from "./acronyms";

describe("acronymsData integrity", () => {
  it("has at least one entry", () => {
    expect(acronymsData.length).toBeGreaterThan(0);
  });

  it("every entry has the required non-empty string fields", () => {
    const required: (keyof Acronym)[] = [
      "id",
      "acronym",
      "category",
      "fullName",
      "description",
    ];
    for (const entry of acronymsData) {
      for (const field of required) {
        expect(typeof entry[field], `${entry.id}.${field}`).toBe("string");
        expect((entry[field] as string).length, `${entry.id}.${field}`).toBeGreaterThan(0);
      }
    }
  });

  it("every entry has a known category", () => {
    for (const entry of acronymsData) {
      expect(CATEGORY_META[entry.category], `${entry.id}.category=${entry.category}`).toBeDefined();
    }
  });

  it("has unique ids", () => {
    const ids = acronymsData.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("repeats an acronym only for a different organisation", () => {
    const keys = acronymsData.map((a) => `${a.acronym}|${a.fullName}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("established, when present, is a four-digit year", () => {
    for (const entry of acronymsData) {
      if (entry.established === undefined) continue;
      expect(entry.established, `${entry.id}.established`).toMatch(/^\d{4}$/);
    }
  });

  it("website, when present, is an https link", () => {
    for (const entry of acronymsData) {
      if (entry.website === undefined) continue;
      expect(entry.website, `${entry.id}.website`).toMatch(/^https:\/\/\S+$/);
    }
  });

  it("aliases, when present, is a non-empty array of non-empty trimmed strings", () => {
    for (const entry of acronymsData) {
      if (entry.aliases === undefined) continue;
      expect(Array.isArray(entry.aliases), `${entry.id}.aliases`).toBe(true);
      expect(entry.aliases.length, `${entry.id}.aliases`).toBeGreaterThan(0);
      for (const alias of entry.aliases) {
        expect(typeof alias, `${entry.id}.aliases`).toBe("string");
        expect(alias.trim(), `${entry.id}.aliases`).toBe(alias);
        expect(alias.length, `${entry.id}.aliases`).toBeGreaterThan(0);
      }
    }
  });

  it("no entry's fullName starts with its own acronym as a standalone word", () => {
    for (const entry of acronymsData) {
      const escaped = entry.acronym.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = new RegExp(`^${escaped}(?:$|[^A-Za-z0-9])`, "i");
      expect(entry.fullName, `${entry.id}.fullName`).not.toMatch(pattern);
    }
  });

  it("explains every category to visitors", () => {
    for (const meta of Object.values(CATEGORY_META)) {
      expect(meta.about.length, meta.label).toBeGreaterThan(0);
    }
  });

  it("labels satirical entries as satire", () => {
    expect(CATEGORY_META.other.label).toBe("Satire");
  });

  it("leaves satirical entries out of the factual list", () => {
    const names = factualAcronyms.map((a) => a.acronym);
    expect(names).not.toContain("IRIE");
    expect(names).not.toContain("CANDO");
    expect(factualAcronyms.length).toBe(
      acronymsData.filter((a) => a.category !== "other").length,
    );
    expect(factualAcronyms.length).toBeGreaterThan(0);
  });
});
