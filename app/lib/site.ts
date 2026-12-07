import type { Metadata } from "next";

const DEFAULT_PROPOSE_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLSfk2033SkPpdD7JWd_kL4T4a6n9eK0qi6TUhjf04hoddkDB1A/viewform";
const DEFAULT_PROPOSE_ACRONYM_FIELD = "entry.1802781870";

const DEFAULT_CORRECTION_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLSfVRKZHdpDSDMa2dFmuC33k8YIngcfS-Q4lStEmJhD1MxUwXw/viewform";
const DEFAULT_CORRECTION_ENTRY_FIELD = "entry.2053553445";

export interface FormConfig {
  /** Clean form URL opened when no value is being pre-filled. */
  baseUrl: string;
  /** Query parameter name used to pre-fill a value (e.g. `entry.123456` or `acronym`), or `null` when none. */
  prefillField: string | null;
}

// Accepts a plain form link (Google Forms, forms.gle, GitHub issue template) OR
// a Google Forms "Get pre-filled link" URL (`...?usp=pp_url&entry.12345=NHT`).
// When a pre-filled Google Form URL is passed, the placeholder `entry.*` param
// is extracted as `prefillField` and stripped from `baseUrl` so normal clicks
// still open a blank form.
export function parseFormConfig(
  rawUrl: string | undefined,
  explicitField: string | undefined,
  fallbackUrl: string,
  fallbackField: string,
): FormConfig {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return { baseUrl: fallbackUrl, prefillField: explicitField?.trim() || fallbackField };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { baseUrl: trimmed, prefillField: explicitField?.trim() || null };
  }

  let detectedField: string | null = null;
  const isGoogleForm =
    parsed.hostname === "docs.google.com" && parsed.pathname.includes("/forms/");

  if (isGoogleForm) {
    for (const key of [...parsed.searchParams.keys()]) {
      if (/^entry\.\d+$/.test(key)) {
        if (!detectedField) detectedField = key;
        parsed.searchParams.delete(key);
      }
    }
    if (parsed.searchParams.get("usp") === "pp_url") {
      parsed.searchParams.delete("usp");
    }
  }

  const normalizedUrl = parsed.toString();
  const matchedDefaultField = normalizedUrl === fallbackUrl ? fallbackField : null;

  return {
    baseUrl: normalizedUrl,
    prefillField: explicitField?.trim() || detectedField || matchedDefaultField,
  };
}

// Append a pre-filled query parameter safely to either a Google Form or a GitHub
// issue template URL, preserving `%20` encoding and activating `usp=pp_url` on
// Google Forms so pre-filling always takes effect.
export function appendPrefillParam(
  baseUrl: string,
  field: string | null | undefined,
  value: string,
): string {
  if (!field) return baseUrl;
  let cleanBase = baseUrl;
  let isGoogleForm = false;
  try {
    const parsed = new URL(baseUrl);
    isGoogleForm =
      parsed.hostname === "docs.google.com" && parsed.pathname.includes("/forms/");
    if (isGoogleForm && parsed.searchParams.has("usp")) {
      parsed.searchParams.delete("usp");
      cleanBase = parsed.toString();
    }
  } catch {
    /* keep baseUrl as-is */
  }
  const sep = cleanBase.includes("?") ? "&" : "?";
  const uspPrefix = isGoogleForm ? "usp=pp_url&" : "";
  return `${cleanBase}${sep}${uspPrefix}${encodeURIComponent(field)}=${encodeURIComponent(value)}`;
}

const proposeForm = parseFormConfig(
  process.env.NEXT_PUBLIC_PROPOSE_FORM_URL,
  process.env.NEXT_PUBLIC_PROPOSE_ACRONYM_FIELD,
  DEFAULT_PROPOSE_URL,
  DEFAULT_PROPOSE_ACRONYM_FIELD,
);

const correctionForm = parseFormConfig(
  process.env.NEXT_PUBLIC_CORRECTION_FORM_URL,
  process.env.NEXT_PUBLIC_CORRECTION_ENTRY_FIELD,
  DEFAULT_CORRECTION_URL,
  DEFAULT_CORRECTION_ENTRY_FIELD,
);

export const siteConfig = {
  name: "Acronyms JA",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://acronymsja.com",
  repoUrl: "https://github.com/everonegraham/acronymsja",
  proposeUrl: proposeForm.baseUrl,
  proposeAcronymField: proposeForm.prefillField,
  correctionUrl: correctionForm.baseUrl,
  correctionEntryField: correctionForm.prefillField,
  title: "Acronyms JA — Jamaican Acronyms & Abbreviations",
  description:
    "Look up what any Jamaican acronym stands for. A searchable directory of acronyms and abbreviations from across Jamaica — government, business, education and more — with full names, established years, and descriptions.",
  tagline: "The Jamaican Acronyms Directory",
};

// The correction form with the entry filled in. The full name is included because
// one acronym can belong to several organisations. Works with both Google Forms
// (`entry.XXXX`) and the default GitHub form (`entry` in correction.yml).
export function correctionUrlFor(
  acronym: string,
  fullName: string,
  baseUrl: string = siteConfig.correctionUrl,
  field: string | null = siteConfig.correctionEntryField,
): string {
  return appendPrefillParam(baseUrl, field, `${acronym} (${fullName})`);
}

// Per-page metadata that overrides the root layout's Open Graph and Twitter tags
// so shared links to subpages preview that page instead of the homepage. Next.js
// replaces the entire `openGraph`/`twitter` object on override, so we explicitly
// re-attach the generated `/opengraph-image` and `/twitter-image` assets.
export function pageMetadata(input: {
  title: string;
  description: string;
  path: string;
  image?: string;
  twitterImage?: string;
  imageAlt?: string;
}): Metadata {
  const fullTitle = `${input.title} · ${siteConfig.name}`;
  const image = input.image ?? "/opengraph-image";
  const twitterImage = input.twitterImage ?? "/twitter-image";
  const imageAlt = input.imageAlt ?? `${siteConfig.name} — ${siteConfig.tagline}`;
  return {
    title: input.title,
    description: input.description,
    alternates: { canonical: input.path },
    openGraph: {
      type: "website",
      locale: "en_JM",
      siteName: siteConfig.name,
      url: input.path,
      title: fullTitle,
      description: input.description,
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: imageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description: input.description,
      images: [
        {
          url: twitterImage,
          alt: imageAlt,
        },
      ],
    },
  };
}
