import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { correctionUrlFor, siteConfig } from "./site";

describe("correctionUrlFor", () => {
  it("fills in the entry, safely encoded", () => {
    expect(correctionUrlFor("HEART/NSTA", "Human & Resource")).toBe(
      `${siteConfig.correctionUrl}&entry=HEART%2FNSTA%20(Human%20%26%20Resource)`,
    );
  });

  it("uses a field that exists on the correction form", () => {
    const form = readFileSync(".github/ISSUE_TEMPLATE/correction.yml", "utf8");
    expect(form).toMatch(/^\s*id: entry$/m);
  });
});
