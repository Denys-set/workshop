import {
  conjugateRegular,
  conjugateVerb,
  PRONOUNS,
  type ConjugatableVerb,
  type Mood,
  type Person,
  type StoredForm,
  type Tense,
} from "@/lib/conjugation";
import { PERSONS } from "@/lib/conjugation/types";

export type QuestionKind = "type" | "multiple_choice" | "fill_blank";

export interface VerbEntry {
  verb: ConjugatableVerb & { id: number; english: string; russian?: string };
  stored: StoredForm[];
}

export interface QuestionItem {
  entry: VerbEntry;
  mood: Mood;
  tense: Tense;
  person: Person;
}

export interface Question {
  verbId: number;
  infinitive: string;
  english: string;
  russian?: string;
  mood: Mood;
  tense: Tense;
  person: Person;
  pronoun: string;
  kind: QuestionKind;
  prompt: string;
  expected: string;
  options?: string[]; // only for multiple_choice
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

/** Plausible wrong options: other persons of the same verb + a regularized form of an irregular. */
export function generateDistractors(
  item: QuestionItem,
  expected: string,
  rng: Rng = Math.random,
  filler: string[] = []
): string[] {
  const { entry, mood, tense } = item;
  const pool = new Set<string>();

  for (const p of PERSONS) {
    if (p === item.person) continue;
    const f = conjugateVerb(entry.verb, { mood, tense, person: p }, entry.stored);
    if (f && f !== expected) pool.add(f);
  }

  if (entry.verb.isIrregular) {
    const regularized = conjugateRegular(entry.verb.infinitive, { mood, tense, person: item.person }, { isc: entry.verb.isc });
    if (regularized && regularized !== expected) pool.add(regularized);
  }

  for (const f of filler) {
    if (f && f !== expected) pool.add(f);
  }

  return shuffle([...pool], rng).slice(0, 3);
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Build a Question from an item. Returns null if the verb can't be reliably conjugated. */
export function generateQuestion(
  item: QuestionItem,
  kind: QuestionKind,
  rng: Rng = Math.random,
  filler: string[] = []
): Question | null {
  const { entry, mood, tense, person } = item;
  const expected = conjugateVerb(entry.verb, { mood, tense, person }, entry.stored);
  if (!expected) return null;

  const pronoun = PRONOUNS[person];
  const base: Question = {
    verbId: entry.verb.id,
    infinitive: entry.verb.infinitive,
    english: entry.verb.english,
    russian: entry.verb.russian,
    mood,
    tense,
    person,
    pronoun,
    kind,
    prompt: `${pronoun} • ${entry.verb.infinitive}`,
    expected,
  };

  if (kind === "multiple_choice") {
    const distractors = generateDistractors(item, expected, rng, filler);
    if (distractors.length < 2) {
      // Not enough plausible options — fall back to free typing.
      return { ...base, kind: "type" };
    }
    base.options = shuffle([expected, ...distractors], rng);
  } else if (kind === "fill_blank") {
    base.prompt = `${cap(pronoun)} ___ (${entry.verb.infinitive})`;
  }

  return base;
}
