export const siteConfig = {
  name: "Acronyms JA",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://acronymsja.com",
  repoUrl: "https://github.com/everonegraham/acronymsja",
  proposeUrl:
    "https://github.com/everonegraham/acronymsja/issues/new?template=new-acronym.yml",
  correctionUrl:
    "https://github.com/everonegraham/acronymsja/issues/new?template=correction.yml",
  title: "Acronyms JA — Jamaican Acronyms & Abbreviations",
  description:
    "Look up what any Jamaican acronym stands for. A searchable directory of acronyms and abbreviations from across Jamaica — government, business, education and more — with full names, established years, and descriptions.",
  tagline: "The Jamaican Acronyms Directory",
};

// The correction form with the entry filled in. The full name is included because
// one acronym can belong to several organisations. "entry" is the field id in
// .github/ISSUE_TEMPLATE/correction.yml.
export function correctionUrlFor(acronym: string, fullName: string): string {
  return `${siteConfig.correctionUrl}&entry=${encodeURIComponent(`${acronym} (${fullName})`)}`;
}
