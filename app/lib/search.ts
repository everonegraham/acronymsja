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

// Optimal String Alignment (restricted Damerau-Levenshtein) distance:
// insertions, deletions, substitutions, and adjacent transpositions each cost 1.
function damerauDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const d: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) d[i][0] = i;
  for (let j = 0; j <= n; j++) d[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, d[i - 2][j - 2] + 1);
      }
      d[i][j] = best;
    }
  }
  return d[m][n];
}

interface FuzzyScore {
  // 0 = acronym/alias typo, 1 = fullName/alias word typo
  kind: 0 | 1;
  distance: number;
  lenDelta: number;
}

interface FuzzyCandidate extends FuzzyScore {
  entry: Acronym;
}

function isBetterScore(next: FuzzyScore, current: FuzzyScore | null): boolean {
  if (!current) return true;
  if (next.kind !== current.kind) return next.kind < current.kind;
  if (next.distance !== current.distance) return next.distance < current.distance;
  return next.lenDelta < current.lenDelta;
}

// Typo-tolerant suggestions for queries that do not match normally.
// Adjacent swaps (e.g. NTH -> NHT, STTAIN -> STATIN) count as one edit.
export function fuzzySuggestions(
  entries: Acronym[],
  query: string,
  limit = 4,
): Acronym[] {
  if (limit <= 0) return [];
  const tokens = queryTokens(query);
  const joined = tokens.join("");
  if (joined.length < 3) return [];

  const singleWord = tokens.length === 1 && tokens[0].length >= 4 ? tokens[0] : null;
  const candidates: FuzzyCandidate[] = [];

  for (const entry of entries) {
    if (matchTier(entry, query) !== null) continue;

    let best: FuzzyScore | null = null;
    const aliases = entry.aliases ?? [];
    const acronymTargets = [compact(entry.acronym), ...aliases.map(compact)];

    for (const target of acronymTargets) {
      if (target.length < 3) continue;
      const maxDist = target.length <= 4 ? 1 : 2;
      const lenDelta = Math.abs(joined.length - target.length);
      if (lenDelta > maxDist) continue;
      const distance = damerauDistance(joined, target);
      if (distance <= maxDist) {
        const score: FuzzyScore = { kind: 0, distance, lenDelta };
        if (isBetterScore(score, best)) best = score;
      }
    }

    if (singleWord && !best) {
      const words = [...queryTokens(entry.fullName), ...aliases.flatMap(queryTokens)];
      for (const word of words) {
        if (word.length < 4) continue;
        const lenDelta = Math.abs(singleWord.length - word.length);
        if (lenDelta > 1) continue;
        const distance = damerauDistance(singleWord, word);
        if (distance <= 1) {
          const score: FuzzyScore = { kind: 1, distance, lenDelta };
          if (isBetterScore(score, best)) best = score;
        }
      }
    }

    if (best) {
      candidates.push({ entry, ...best });
    }
  }

  candidates.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind - b.kind;
    if (a.distance !== b.distance) return a.distance - b.distance;
    if (a.lenDelta !== b.lenDelta) return a.lenDelta - b.lenDelta;
    const acroCmp = a.entry.acronym.localeCompare(b.entry.acronym);
    if (acroCmp !== 0) return acroCmp;
    return a.entry.fullName.localeCompare(b.entry.fullName);
  });

  return candidates.slice(0, limit).map((c) => c.entry);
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
