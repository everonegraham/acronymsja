import type { Acronym } from "./acronyms";
import { appendPrefillParam } from "./site";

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

// How strongly an entry matches, lower is stronger: 0 exact acronym or alias,
// 1 acronym prefix, 2 acronym or alias substring, 3 all words in the full name
// or an alias, 4 all words somewhere in the entry. Returns null for no match.
// Words may appear in any order.
export function matchTier(entry: Acronym, query: string): number | null {
  const tokens = queryTokens(query);
  if (tokens.length === 0) return null;
  const joined = tokens.join("");
  const acronym = compact(entry.acronym);
  const aliases = entry.aliases ?? [];
  const compactAliases = aliases.map(compact);
  if (acronym === joined || compactAliases.some((a) => a === joined)) return 0;
  if (acronym.startsWith(joined)) return 1;
  if (acronym.includes(joined) || compactAliases.some((a) => a.includes(joined))) return 2;
  const name = normalizeText(entry.fullName);
  const normAliases = aliases.map(normalizeText);
  if (
    tokens.every((t) => name.includes(t)) ||
    normAliases.some((a) => tokens.every((t) => a.includes(t)))
  ) {
    return 3;
  }
  const all = normalizeText(
    `${entry.acronym} ${entry.fullName} ${aliases.join(" ")} ${entry.description}`,
  );
  if (tokens.every((t) => all.includes(t))) return 4;
  return null;
}

// The propose form URL, with the acronym field filled in when the failed search
// looks like an acronym. Works with both Google Forms (`entry.XXXX`) and the
// default GitHub form (`acronym` in new-acronym.yml).
export function proposeUrlFor(
  query: string,
  baseUrl: string,
  field: string | null = "acronym",
): string {
  const q = query.trim();
  if (!/^[A-Za-z][A-Za-z0-9./&-]{1,14}$/.test(q)) return baseUrl;
  return appendPrefillParam(baseUrl, field, q.toUpperCase());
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
