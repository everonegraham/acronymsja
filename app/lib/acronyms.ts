import rawAcronymsData from "./acronyms.json";

export type Category = "government" | "public" | "private" | "civic" | "other";

export interface Acronym {
  id: string;
  acronym: string;
  category: Category;
  fullName: string;
  description: string;
  aliases?: string[];
  website?: string;
  established?: string;
}

// Display metadata for each category — label shown on badges/filters, a plain
// explanation for visitors, and the Tailwind classes used to colour them. Order here
// is the order filters appear.
export const CATEGORY_META: Record<
  Category,
  { label: string; about: string; badge: string }
> = {
  government: {
    label: "Government",
    about: "Ministries and central government departments.",
    badge:
      "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-400/25",
  },
  public: {
    label: "Public",
    about: "State agencies, statutory bodies, public companies and universities, and state programmes.",
    badge:
      "bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-400/25",
  },
  private: {
    label: "Private",
    about: "Companies and business or trade groups.",
    badge:
      "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-400/25",
  },
  civic: {
    label: "Civic",
    about: "Non-profits, faith groups, unions, and sports, professional and cultural associations.",
    badge:
      "bg-violet-50 text-violet-700 ring-violet-600/20 dark:bg-violet-950/60 dark:text-violet-300 dark:ring-violet-400/25",
  },
  other: {
    label: "Satire",
    about: "Jokes and parodies, not real organisations.",
    badge:
      "bg-slate-100 text-slate-600 ring-slate-500/20 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-500/35",
  },
};

export const CATEGORY_ORDER = Object.keys(CATEGORY_META) as Category[];

export const acronymsData: Acronym[] = rawAcronymsData as Acronym[];

// Real entries only. Games must not quiz people on satirical entries as if they were fact.
export const factualAcronyms: Acronym[] = acronymsData.filter((a) => a.category !== "other");
