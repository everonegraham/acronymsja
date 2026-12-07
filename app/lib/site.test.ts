import { describe, it, expect } from "vitest";
import {
  appendPrefillParam,
  correctionUrlFor,
  pageMetadata,
  parseFormConfig,
  siteConfig,
} from "./site";

describe("parseFormConfig and appendPrefillParam", () => {
  const gform = "https://docs.google.com/forms/d/e/1FAIpQLTest/viewform";

  it("extracts entry field and strips placeholder from a Google Forms pre-filled link", () => {
    const cfg = parseFormConfig(
      `${gform}?usp=pp_url&entry.123456789=NHT`,
      undefined,
      "https://fallback.example/",
      "acronym",
    );
    expect(cfg).toEqual({
      baseUrl: gform,
      prefillField: "entry.123456789",
    });
  });

  it("keeps plain Google Forms URLs clean when no prefill field is configured", () => {
    const cfg = parseFormConfig(
      `${gform}?usp=sf_link`,
      undefined,
      "https://fallback.example/",
      "acronym",
    );
    expect(cfg).toEqual({
      baseUrl: `${gform}?usp=sf_link`,
      prefillField: null,
    });
    expect(appendPrefillParam(cfg.baseUrl, cfg.prefillField, "NHT")).toBe(cfg.baseUrl);
  });

  it("builds a valid usp=pp_url Google Forms pre-fill URL", () => {
    expect(appendPrefillParam(`${gform}?usp=sf_link`, "entry.98765", "NHT (National Housing Trust)")).toBe(
      `${gform}?usp=pp_url&entry.98765=NHT%20(National%20Housing%20Trust)`,
    );
  });

  it("keeps the default prefill field when the raw URL matches the default form", () => {
    expect(parseFormConfig(gform, undefined, gform, "entry.1802781870")).toEqual({
      baseUrl: gform,
      prefillField: "entry.1802781870",
    });
  });

  it("falls back to the default URL and field when unset", () => {
    expect(
      parseFormConfig(undefined, undefined, "https://github.com/o/r/issues/new?template=x.yml", "acronym"),
    ).toEqual({
      baseUrl: "https://github.com/o/r/issues/new?template=x.yml",
      prefillField: "acronym",
    });
  });
});

describe("correctionUrlFor", () => {
  it("fills in the default Google Form entry, safely encoded", () => {
    expect(correctionUrlFor("HEART/NSTA", "Human & Resource")).toBe(
      `${siteConfig.correctionUrl}?usp=pp_url&${siteConfig.correctionEntryField}=HEART%2FNSTA%20(Human%20%26%20Resource)`,
    );
  });

  it("supports custom Google Forms URLs with an entry field", () => {
    const gform = "https://docs.google.com/forms/d/e/1FAIpQLTest/viewform";
    expect(correctionUrlFor("NHT", "National Housing Trust", gform, "entry.42")).toBe(
      `${gform}?usp=pp_url&entry.42=NHT%20(National%20Housing%20Trust)`,
    );
  });

  it("points both default site forms to public Google Forms with entry fields", () => {
    expect(siteConfig.proposeUrl).toMatch(/^https:\/\/docs\.google\.com\/forms\/d\/e\/.+\/viewform$/);
    expect(siteConfig.proposeAcronymField).toMatch(/^entry\.\d+$/);
    expect(siteConfig.correctionUrl).toMatch(/^https:\/\/docs\.google\.com\/forms\/d\/e\/.+\/viewform$/);
    expect(siteConfig.correctionEntryField).toMatch(/^entry\.\d+$/);
  });
});

describe("pageMetadata", () => {
  it("builds canonical, Open Graph, and Twitter tags for a subpage", () => {
    const meta = pageMetadata({
      title: "Daily Puzzle",
      description: "One Jamaican acronym a day.",
      path: "/games/daily",
    });

    expect(meta.title).toBe("Daily Puzzle");
    expect(meta.description).toBe("One Jamaican acronym a day.");
    expect(meta.alternates).toEqual({ canonical: "/games/daily" });
    expect(meta.openGraph).toEqual({
      type: "website",
      locale: "en_JM",
      siteName: siteConfig.name,
      url: "/games/daily",
      title: `Daily Puzzle · ${siteConfig.name}`,
      description: "One Jamaican acronym a day.",
      images: [
        {
          url: "/opengraph-image",
          width: 1200,
          height: 630,
          alt: `${siteConfig.name} — ${siteConfig.tagline}`,
        },
      ],
    });
    expect(meta.twitter).toEqual({
      card: "summary_large_image",
      title: `Daily Puzzle · ${siteConfig.name}`,
      description: "One Jamaican acronym a day.",
      images: [
        {
          url: "/twitter-image",
          alt: `${siteConfig.name} — ${siteConfig.tagline}`,
        },
      ],
    });
  });

  it("accepts custom Open Graph and Twitter images and alt text", () => {
    const meta = pageMetadata({
      title: "Daily Puzzle",
      description: "One Jamaican acronym a day.",
      path: "/games/daily",
      image: "/games/daily/opengraph-image",
      twitterImage: "/games/daily/twitter-image",
      imageAlt: "Acronyms JA Daily Puzzle — One Jamaican acronym a day",
    });

    expect(meta.openGraph).toMatchObject({
      images: [
        {
          url: "/games/daily/opengraph-image",
          width: 1200,
          height: 630,
          alt: "Acronyms JA Daily Puzzle — One Jamaican acronym a day",
        },
      ],
    });
    expect(meta.twitter).toMatchObject({
      images: [
        {
          url: "/games/daily/twitter-image",
          alt: "Acronyms JA Daily Puzzle — One Jamaican acronym a day",
        },
      ],
    });
  });
});
