import { canConjugate, type Mood, type Tense } from "@/lib/conjugation";
import { PERSONS, type Person } from "@/lib/conjugation/types";
import type { QuestionItem, VerbEntry } from "./question";
import { isDue, type SrsState } from "./srs";

export interface LevelSpec {
  mood: string;
  tense: string; // a Tense, or "mixed"
  verbGroup: string; // token understood below
}

/** Tenses the BOSS / mixed levels draw from — every tense the engine supports. Any combo an
 *  irregular can't produce is still filtered out per-item by canConjugate, so this never
 *  surfaces a wrong answer. */
const MIXED_TENSES: { mood: Mood; tense: Tense }[] = [
  { mood: "indicativo", tense: "presente" },
  { mood: "indicativo", tense: "passato_prossimo" },
  { mood: "indicativo", tense: "imperfetto" },
  { mood: "indicativo", tense: "passato_remoto" },
  { mood: "indicativo", tense: "futuro_semplice" },
  { mood: "condizionale", tense: "condizionale_presente" },
  { mood: "congiuntivo", tense: "congiuntivo_presente" },
  { mood: "congiuntivo", tense: "congiuntivo_imperfetto" },
];

const CORE_IRREGULARS = new Set(["fare", "andare", "stare", "dare"]);

/** Does a verb belong to this level's verb group token? */
function matchesGroup(entry: VerbEntry, token: string): boolean {
  const v = entry.verb;
  switch (token) {
    case "-are":
      return !v.isIrregular && v.group === "-are";
    case "-ere":
      return !v.isIrregular && v.group === "-ere";
    case "-ire":
      return !v.isIrregular && v.group === "-ire";
    case "regular_ere_ire":
      return !v.isIrregular && (v.group === "-ere" || v.group === "-ire");
    case "regular":
      return !v.isIrregular;
    case "irregular":
      return v.isIrregular;
    case "essere_avere":
      return v.infinitive === "essere" || v.infinitive === "avere";
    case "core_irregulars":
      return CORE_IRREGULARS.has(v.infinitive);
    case "pp_avere":
      return v.aux === "avere";
    case "pp_essere":
      return v.aux === "essere";
    case "mixed_future":
    case "mixed":
    default:
      return true;
  }
}

/** The (mood, tense) combos this level asks about. */
function tensesFor(level: LevelSpec): { mood: Mood; tense: Tense }[] {
  if (level.tense === "mixed") return MIXED_TENSES;
  return [{ mood: level.mood as Mood, tense: level.tense as Tense }];
}

type Rng = () => number;

function shuffle<T>(arr: T[], rng: Rng): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const itemKey = (verbId: number, tense: string, person: string) =>
  `${verbId}|${tense}|${person}`;

interface Bucket {
  items: QuestionItem[];
  weight: number;
}

/**
 * Draw `count` items by weighted-random interleaving across buckets. Each draw picks a bucket by
 * weight (so review is favored) but still mixes in fresh/known material — so consecutive runs of
 * the same level look genuinely different, not just reshuffled. Avoids repeating a verb back-to-back.
 */
function weightedInterleave(buckets: Bucket[], count: number, rng: Rng): QuestionItem[] {
  const result: QuestionItem[] = [];
  while (result.length < count) {
    const avail = buckets.filter((b) => b.items.length > 0);
    if (avail.length === 0) break;

    const total = avail.reduce((s, b) => s + b.weight, 0);
    let r = rng() * total;
    let chosen = avail[0];
    for (const b of avail) {
      if (r < b.weight) { chosen = b; break; }
      r -= b.weight;
    }

    // Prefer not to repeat the previous verb back-to-back.
    const lastVerb = result[result.length - 1]?.entry.verb.id;
    if (chosen.items[0].entry.verb.id === lastVerb) {
      const alt = avail.find((b) => b.items[0].entry.verb.id !== lastVerb);
      if (alt) chosen = alt;
    }
    result.push(chosen.items.shift()!);
  }
  return result;
}

/**
 * Build an ordered pool of questions for this user + level.
 *
 * Priority: due SRS items first (resurface what you're forgetting), then "edge" items the player
 * is mid-learning (mastery 1-3), then fresh material, then already-mastered items. This biases
 * practice toward the player's growing edge while still introducing new verbs.
 */
export function buildPool(
  entries: VerbEntry[],
  level: LevelSpec,
  progress: Map<string, SrsState>,
  opts: { now: Date; count: number; rng?: Rng }
): QuestionItem[] {
  const rng = opts.rng ?? Math.random;
  const combos = tensesFor(level);

  const due: QuestionItem[] = [];
  const edge: QuestionItem[] = [];
  const fresh: QuestionItem[] = [];
  const known: QuestionItem[] = [];

  for (const entry of entries) {
    if (!matchesGroup(entry, level.verbGroup)) continue;
    for (const { mood, tense } of combos) {
      for (const person of PERSONS) {
        const spec = { mood, tense, person: person as Person };
        if (!canConjugate(entry.verb, spec, entry.stored)) continue; // never serve a wrong answer
        const item: QuestionItem = { entry, mood, tense, person: person as Person };
        const st = progress.get(itemKey(entry.verb.id, tense, person));
        if (!st) fresh.push(item);
        else if (isDue(st, opts.now) && st.mastery < 5) due.push(item);
        else if (st.mastery >= 1 && st.mastery <= 3) edge.push(item);
        else known.push(item);
      }
    }
  }

  // Weighted draw favors review (due > edge) but always blends in fresh + a little known, so
  // repeated plays of the same level feel different rather than reshuffled.
  return weightedInterleave(
    [
      { items: shuffle(due, rng), weight: 5 },
      { items: shuffle(edge, rng), weight: 4 },
      { items: shuffle(fresh, rng), weight: 3 },
      { items: shuffle(known, rng), weight: 1 },
    ],
    opts.count,
    rng
  );
}
