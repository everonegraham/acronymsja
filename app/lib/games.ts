import type { Acronym } from "./acronyms";

const OPTIONS_PER_QUESTION = 4;
export const DEFAULT_ROUND_LENGTH = 10;

// Satire entries (category === "other", e.g. CANDO, IRIE) must never appear as
// game targets or quiz distractors.
export function isPlayableEntry(entry: Acronym): boolean {
  return entry.category !== "other";
}

export function filterPlayableEntries(entries: readonly Acronym[]): Acronym[] {
  return entries.filter(isPlayableEntry);
}

export function countDistinctPlayableEntries(entries: readonly Acronym[]): number {
  return new Set(
    filterPlayableEntries(entries).map((entry) => entry.acronym.toUpperCase()),
  ).size;
}

export interface QuizOption {
  key: string;
  label: string;
  correct: boolean;
}

export interface QuizQuestion {
  id: string;
  acronym: string;
  fullName: string;
  description: string;
  options: QuizOption[];
}

export interface GuessRound {
  entry: Acronym;
  blanks: number[];
}

// Fisher–Yates shuffle — returns a new array, leaves the input untouched.
export function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Pick up to `count` entries with distinct uppercase acronyms, shuffled fairly
// so colliding acronyms (such as the two JCC entries) never appear together in
// the same round while each still gets an equal chance across rounds.
function pickDistinctTargets(pool: readonly Acronym[], count: number): Acronym[] {
  if (Number.isNaN(count) || count <= 0) return [];
  const picked: Acronym[] = [];
  const seenAcronyms = new Set<string>();
  for (const entry of shuffle(pool)) {
    const key = entry.acronym.toUpperCase();
    if (seenAcronyms.has(key)) continue;
    seenAcronyms.add(key);
    picked.push(entry);
    if (picked.length >= count) break;
  }
  return picked;
}

// ---------------------------------------------------------------------------
// Quiz distractor generation (pure per-pool vocabulary and acronym alignment)
// ---------------------------------------------------------------------------

// Grammatical glue that doesn't always contribute a letter to an acronym
// ("Ministry of Health and Wellness" → MOHW keeps "of" but drops "and"). We
// don't keep a hand-maintained stopword list: in a title-cased name the glue
// words are exactly the lowercase ones (of, the, and, or, through …), while
// every content word is capitalised — so the data tells them apart for free, and
// new entries need no list upkeep. (The acronyms mirror this too: "OoC" = Office
// of Cabinet, where the lowercase "o" is the glue word "of".)

interface Token {
  orig: string; // the word exactly as written, punctuation included ("Composers,")
  raw: string; // surrounding punctuation trimmed ("Teachers'" → "Teachers")
  norm: string; // lowercase alphanumerics, for comparison
}

const normalize = (w: string) => w.toLowerCase().replace(/[^a-z0-9]/g, "");
const trimPunct = (w: string) => w.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "");

// Split a full name into comparable tokens, dropping empties. `orig` is kept so a
// generated option can preserve the answer's exact punctuation (commas, etc.) —
// otherwise the comma'd answer would stand out from comma-less distractors.
function splitWords(name: string): Token[] {
  return name
    .split(/\s+/)
    .map((r) => ({ orig: r, raw: trimPunct(r), norm: normalize(r) }))
    .filter((t) => t.norm);
}

const wordKey = (tokens: Token[]) => tokens.map((t) => t.norm).join(" ");

// An embedded acronym such as "JMMB" or "WADA" — excluded from the swap
// vocabulary so options don't read like "Bank of JMMB".
const isAcronymWord = (t: Token) => t.raw.length > 1 && t.raw === t.raw.toUpperCase();

// Letters of an acronym only (drops spaces/punctuation, e.g. "JN Group").
function letters(acronym: string): string {
  return acronym.toUpperCase().replace(/[^A-Z]/g, "");
}

interface PoolIndex {
  glueWords: Set<string>;
  realNameKeys: Set<string>;
  vocabByLetter: Record<string, Token[]>;
}

function buildPoolIndex(pool: Acronym[]): PoolIndex {
  // Glue words derived from the pool: any word that ever appears with a lowercase
  // leading letter (of, the, and, or, through …). A set rather than a per-token
  // casing test, so it also catches a title-leading "The" ("The University of the
  // West Indies") — capitalised there, but still glue. Never swapped out, so a
  // generated option keeps the answer's skeleton.
  const glueWords = new Set<string>();
  for (const a of pool) {
    for (const raw of a.fullName.split(/\s+/)) {
      const w = trimPunct(raw);
      if (w && /^[a-z]/.test(w)) glueWords.add(normalize(w));
    }
  }

  // Every distinct real full name (normalized) — so a generated distractor that
  // accidentally spells out a real organisation can be rejected.
  const realNameKeys = new Set(pool.map((a) => wordKey(splitWords(a.fullName))));

  // Real content words grouped by their first letter. Replacing a word with
  // another from the same letter-bucket keeps the option spelling the acronym.
  const vocabByLetter: Record<string, Token[]> = {};
  const seen = new Set<string>();
  for (const a of pool) {
    for (const t of splitWords(a.fullName)) {
      if (glueWords.has(t.norm) || isAcronymWord(t) || t.raw.length < 3) continue;
      const letter = t.raw[0]?.toUpperCase();
      if (!letter) continue;
      const dedupe = `${letter}|${t.norm}`;
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
      (vocabByLetter[letter] ??= []).push(t);
    }
  }

  return { glueWords, realNameKeys, vocabByLetter };
}

interface AlignedToken extends Token {
  clen: number; // how many leading acronym letters this word spells (0 = none)
}

// Work out which words spell the acronym, left to right: each word greedily
// consumes as many of the next acronym letters as match its own leading letters.
// Usually that's one letter ("Health" → H), but it lets a word supply several
// ("Company" → "Co" in TPDCo, "Jamaica" → "Jam" in JAMPRO). Words that match
// nothing (skipped glue, backronym filler) get clen 0. Returns the tagged words
// if every acronym letter was matched, else null (e.g. SPARK, whose K comes from
// the *end* of "Network") — those fall back to real lookalikes.
function alignToAcronym(target: Acronym): AlignedToken[] | null {
  const acro = letters(target.acronym);
  const tokens: AlignedToken[] = splitWords(target.fullName).map((t) => ({
    ...t,
    clen: 0,
  }));
  let p = 0;
  for (const t of tokens) {
    const upper = t.raw.toUpperCase();
    let k = 0;
    while (p + k < acro.length && k < upper.length && acro[p + k] === upper[k]) k++;
    if (k > 0) {
      t.clen = k;
      p += k;
    }
  }
  return p === acro.length ? tokens : null;
}

// Length of the shared leading run of two strings — used to reject near-duplicate
// swaps like "Jamaica"/"Jamaicans" or "Ministry"/"Minister" that read as typos.
function commonPrefix(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

// Generate up to `n` distractors that keep the answer's exact structure but swap
// a letter-bearing word for another real word starting with the same letter — so
// every option still spells the acronym and reads like a sibling of the answer.
// We rotate which word is swapped across options (round-robin over the slots), so
// the choices differ in different positions instead of all in the same one.
function generateDistractors(target: Acronym, index: PoolIndex, n: number): string[] {
  const tokens = alignToAcronym(target);
  if (!tokens) return [];

  const correctKey = wordKey(tokens);
  // Swappable slots: the letter-bearing content words.
  const slots = tokens
    .map((t, i) => ({ t, i }))
    .filter((s) => s.t.clen > 0 && !index.glueWords.has(s.t.norm));
  if (!slots.length) return [];

  const out: string[] = [];
  const usedKeys = new Set<string>();

  // Swap one word, returning the new name — or null if the replacement doesn't
  // spell the same letter(s), is the same/near-duplicate word, repeats a word
  // already in the name, or reproduces the answer or a real organisation.
  const trySwap = (slotIndex: number, repl: Token): string | null => {
    const original = tokens[slotIndex];
    // The replacement must start with the exact letters this slot spells (just
    // the first letter normally, but "Co"/"Jam" for multi-letter slots), so the
    // option still spells the acronym.
    const prefix = original.raw.slice(0, original.clen).toUpperCase();
    if (!repl.raw.toUpperCase().startsWith(prefix)) return null;
    if (repl.norm === original.norm || commonPrefix(repl.norm, original.norm) >= 5) {
      return null;
    }
    if (tokens.some((t, idx) => idx !== slotIndex && t.norm === repl.norm)) return null;
    // Rebuild from each word's original form (punctuation intact); only the
    // swapped slot changes, keeping its surrounding punctuation ("Composers," →
    // "Composers," stays, "Authors" → "Animals").
    const o = original.orig;
    const lead = o.match(/^[^A-Za-z0-9]+/)?.[0] ?? "";
    const trail = o.match(/[^A-Za-z0-9]+$/)?.[0] ?? "";
    const words = tokens.map((t) => t.orig);
    words[slotIndex] = lead + repl.raw + trail;
    const name = words.join(" ");
    const key = wordKey(splitWords(name));
    if (key === correctKey || index.realNameKeys.has(key) || usedKeys.has(key)) return null;
    usedKeys.add(key);
    return name;
  };

  // Several round-robin passes; each pass swaps one fresh word per slot, so the
  // first few distractors each change a different position.
  const order = shuffle(slots);
  for (let pass = 0; pass < 12 && out.length < n; pass++) {
    for (const slot of order) {
      if (out.length >= n) break;
      const candidates = shuffle(index.vocabByLetter[slot.t.raw[0].toUpperCase()] ?? []);
      for (const repl of candidates) {
        const name = trySwap(slot.i, repl);
        if (name) {
          out.push(name);
          break;
        }
      }
    }
  }
  return out;
}

// Fallback for names that can't be aligned to their acronym: real entries whose
// acronym most resembles the target's (same first letter, same length, shared
// letters). Keeps all four options convincingly alike even without generation.
function sharedLetters(a: string, b: string): number {
  const remaining = b.split("");
  let count = 0;
  for (const ch of a) {
    const i = remaining.indexOf(ch);
    if (i !== -1) {
      remaining.splice(i, 1);
      count++;
    }
  }
  return count;
}

function acronymSimilarity(a: string, b: string): number {
  const A = letters(a);
  const B = letters(b);
  let score = sharedLetters(A, B);
  if (A[0] === B[0]) score += 3;
  if (A.length === B.length) score += 2;
  return score;
}

function lookalikeDistractors(target: Acronym, pool: Acronym[], n: number): string[] {
  const targetAcro = target.acronym.toUpperCase();
  return shuffle(pool.filter((a) => a.acronym.toUpperCase() !== targetAcro))
    .map((a) => ({ a, score: acronymSimilarity(target.acronym, a.acronym) }))
    .sort((x, y) => y.score - x.score)
    .slice(0, n)
    .map((s) => s.a.fullName);
}

// Build a fresh quiz round: pick up to `count` distinct acronyms as targets,
// and for each assemble four options — the real answer plus three same-acronym
// distractors (generated where possible, real lookalikes otherwise) — shuffled
// so the answer isn't always first. Pass a broader `vocabPool` when `pool` is
// category-filtered so distractor vocabulary stays rich. Satire entries
// (category === "other") are always excluded from both targets and distractors.
export function buildQuizRound(
  pool: readonly Acronym[],
  count: number,
  vocabPool: readonly Acronym[] = pool,
): QuizQuestion[] {
  const playablePool = filterPlayableEntries(pool);
  const targets = pickDistinctTargets(playablePool, count);
  if (targets.length === 0) return [];
  const playableVocab = filterPlayableEntries(vocabPool);
  const distractorPool =
    vocabPool === pool || playableVocab.length === 0
      ? playablePool
      : Array.from(
          new Map(
            [...playableVocab, ...playablePool].map((entry) => [entry.id, entry]),
          ).values(),
        );
  const index = buildPoolIndex(distractorPool);

  return targets.map((target) => {
    const need = OPTIONS_PER_QUESTION - 1;
    const seen = new Set([wordKey(splitWords(target.fullName))]);
    const distractors: string[] = [];

    // Prefer generated (acronym-preserving) distractors, then fill from real
    // lookalikes — deduping by normalized name so options never repeat.
    for (const name of [
      ...generateDistractors(target, index, need),
      ...lookalikeDistractors(target, distractorPool, Math.max(need * 3, 12)),
    ]) {
      if (distractors.length >= need) break;
      const key = wordKey(splitWords(name));
      if (seen.has(key)) continue;
      seen.add(key);
      distractors.push(name);
    }

    const options: QuizOption[] = shuffle([
      { key: "correct", label: target.fullName, correct: true },
      ...distractors.map((label, i) => ({ key: `d${i}`, label, correct: false })),
    ]);

    return {
      id: target.id,
      acronym: target.acronym,
      fullName: target.fullName,
      description: target.description,
      options,
    };
  });
}

// Build a focused quiz round from a custom subset of entries (e.g. a user's
// saved list). Targets come strictly from `targetEntries` (excluding satire),
// while wrong distractors are drawn from `fullPool` (also excluding satire) so
// even a 1–3 entry list gets four plausible, non-duplicate options.
export function buildQuizRoundFromEntries(
  targetEntries: readonly Acronym[],
  fullPool: readonly Acronym[],
  count: number = DEFAULT_ROUND_LENGTH,
): QuizQuestion[] {
  const playableTargets = filterPlayableEntries(targetEntries);
  if (playableTargets.length === 0 || Number.isNaN(count) || count <= 0) {
    return [];
  }
  const roundLength = Math.min(Math.floor(count), playableTargets.length);
  if (roundLength <= 0) return [];
  return buildQuizRound(playableTargets, roundLength, fullPool);
}

// ---------------------------------------------------------------------------
// Fill-in-the-blanks round builder
// ---------------------------------------------------------------------------

function combinations(positions: number[], k: number): number[][] {
  if (k === 1) return positions.map((p) => [p]);
  if (k === 2) {
    const pairs: number[][] = [];
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        pairs.push([positions[i], positions[j]]);
      }
    }
    return pairs;
  }
  return [];
}

function matchesMask(candidateUpper: string, targetUpper: string, blanks: number[]): boolean {
  if (candidateUpper.length !== targetUpper.length) return false;
  for (let i = 0; i < targetUpper.length; i++) {
    if (blanks.includes(i)) {
      if (!/[A-Z]/.test(candidateUpper[i])) return false;
    } else if (candidateUpper[i] !== targetUpper[i]) {
      return false;
    }
  }
  return true;
}

function isUniqueMask(
  targetUpper: string,
  blanks: number[],
  distinctAcronyms: string[],
): boolean {
  return distinctAcronyms.every(
    (other) => other === targetUpper || !matchesMask(other, targetUpper, blanks),
  );
}

// Build a fill-in-the-blanks round: pick up to `count` entries with distinct
// acronyms, and for each hide 1 letter (when 3 or fewer letters) or 2 letters
// (always leaving at least one letter visible and never blanking spaces or
// punctuation). Prefers blank masks whose visible pattern matches only this
// acronym across `maskReferencePool` (defaulting to `pool`), falling back to
// any valid mask if none is unique. Satire entries are always excluded.
export function buildGuessRound(
  pool: readonly Acronym[],
  count: number,
  maskReferencePool?: readonly Acronym[],
): GuessRound[] {
  const playablePool = filterPlayableEntries(pool);
  const targets = pickDistinctTargets(playablePool, count);
  if (targets.length === 0) return [];
  const referenceEntries =
    maskReferencePool && maskReferencePool.length > 0
      ? [...filterPlayableEntries(maskReferencePool), ...playablePool]
      : playablePool;
  const distinctAcronyms = [
    ...new Set(referenceEntries.map((a) => a.acronym.toUpperCase())),
  ];

  return targets.map((entry) => {
    const letterPositions = [...entry.acronym]
      .map((c, i) => (/[a-z]/i.test(c) ? i : -1))
      .filter((i) => i >= 0);

    if (letterPositions.length <= 1) {
      return { entry, blanks: [] };
    }

    const hide = Math.min(letterPositions.length <= 3 ? 1 : 2, letterPositions.length - 1);
    const allMasks = combinations(letterPositions, hide);
    const targetUpper = entry.acronym.toUpperCase();
    const uniqueMasks = allMasks.filter((blanks) =>
      isUniqueMask(targetUpper, blanks, distinctAcronyms),
    );
    const candidates = uniqueMasks.length > 0 ? uniqueMasks : allMasks;
    const blanks = shuffle(candidates)[0] ?? [];
    return { entry, blanks };
  });
}

// Build a focused fill-in-the-blanks round from a custom subset of entries
// (e.g. a user's saved list). Excludes satire entries and caps round length at
// `min(count, distinctPlayableTargets)`. Pass `fullPool` optionally so blank
// masks stay uniquely identifying across the wider directory.
export function buildGuessRoundFromEntries(
  targetEntries: readonly Acronym[],
  count: number = DEFAULT_ROUND_LENGTH,
  fullPool?: readonly Acronym[],
): GuessRound[] {
  const playableTargets = filterPlayableEntries(targetEntries);
  if (playableTargets.length === 0 || Number.isNaN(count) || count <= 0) {
    return [];
  }
  const roundLength = Math.min(Math.floor(count), playableTargets.length);
  if (roundLength <= 0) return [];
  return buildGuessRound(playableTargets, roundLength, fullPool);
}

// ---------------------------------------------------------------------------
// End-of-round feedback copy
// ---------------------------------------------------------------------------

export function scoreBlurb(score: number, total: number): string {
  if (total <= 0) return "Plenty more to discover in the directory.";
  if (score >= total) return "Perfect score — you really know your acronyms!";
  const pct = Math.round((score / total) * 100);
  if (pct >= 70) return "Nicely done. You know your way around.";
  if (pct >= 40) return "Not bad — a little more browsing and you'll have these down.";
  return "Plenty more to discover in the directory.";
}
