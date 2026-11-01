import type { Acronym } from "./acronyms";

// Dots and apostrophes vanish so "N.H.T" reads as "nht" and "men's" as "mens".
function normalizeText(s: string): string {
  return s.toLowerCase().replace(/['’.]/g, "");
}

function compact(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

// Search words in a query: "HEART/NSTA" -> ["heart", "nsta"], "N.H.T" -> ["nht"].
export function queryTokens(query: string): string[] {
  return normalizeText(query).split(/[^a-z0-9]+/).filter(Boolean);
}

// How strongly an entry matches, lower is stronger: 0 exact acronym, 1 acronym
// prefix, 2 acronym substring, 3 all words in the full name, 4 all words somewhere
// in the entry. Returns null for no match. Words may appear in any order.
export function matchTier(entry: Acronym, query: string): number | null {
  const tokens = queryTokens(query);
  if (tokens.length === 0) return null;
  const joined = tokens.join("");
  const acronym = compact(entry.acronym);
  if (acronym === joined) return 0;
  if (acronym.startsWith(joined)) return 1;
  if (acronym.includes(joined)) return 2;
  const name = normalizeText(entry.fullName);
  if (tokens.every((t) => name.includes(t))) return 3;
  const all = normalizeText(`${entry.acronym} ${entry.fullName} ${entry.description}`);
  if (tokens.every((t) => all.includes(t))) return 4;
  return null;
}

// The propose form URL, with the acronym field filled in when the failed search
// looks like an acronym. "acronym" is the field id in new-acronym.yml.
export function proposeUrlFor(query: string, baseUrl: string): string {
  const q = query.trim();
  if (!/^[A-Za-z][A-Za-z0-9./&-]{1,14}$/.test(q)) return baseUrl;
  return `${baseUrl}&acronym=${encodeURIComponent(q.toUpperCase())}`;
}

// What to record for a search with no results, or null if it should not be logged.
// Skips likely personal details: email addresses, phone-like numbers, long text.
export function missQueryToLog(query: string): string | null {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (q.length < 2 || q.length > 30) return null;
  if (q.includes("@")) return null;
  if ((q.match(/\d/g) ?? []).length >= 5) return null;
  if (q.split(" ").length > 3) return null;
  return q;
}
