import { sql } from "drizzle-orm";
import { coachAcceptedVariants, coachExercises, coachWrongVariants, verbs } from "@/db/schema";
import type { Tense } from "@/lib/conjugation/types";
import type { CoachDb } from "./coach-repo";
import type { MistakeCategory } from "./coach-classify";

/**
 * Minimal v1 coach content across all 8 tenses (T13).
 *
 * Modeled on `verb-dataset.ts`'s literal-array style: one entry per exercise slot, each tied to a
 * real verb already seeded by `verb-dataset.ts` (looked up by infinitive at insert time, same as
 * `materializeIrregular` looks verbs up by infinitive via `seed.ts`'s `idByInfinitive` map).
 *
 * Coverage per the task brief: every tense has >=1 `single_word` + >=1 `full_sentence` exercise,
 * each with >=1 accepted variant and >=2 wrong variants; across the full set the wrong variants
 * span all four starter categories. `presente` and `passato_prossimo` (the compound-tense case,
 * AC-04b) include a `full_sentence` exercise; `passato_prossimo`'s exercises treat the
 * auxiliary+participle pair as a single target, and its `full_sentence` exercise's wrong variants
 * include both a wrong-auxiliary and a wrong-participle-agreement mistake.
 *
 * Deeper content (more exercises per tense, full category coverage per tense) is accepted debt
 * per sad.md §11, authored incrementally post-launch — this is deliberately not exhaustive.
 */
export interface CoachWrongVariantSeed {
  variant: string;
  category: MistakeCategory;
}

export interface CoachExerciseSeed {
  tense: Tense;
  verbInfinitive: string;
  person: string;
  type: "single_word" | "full_sentence";
  prompt: string;
  order: number;
  acceptedVariants: string[];
  wrongVariants: CoachWrongVariantSeed[];
}

export const COACH_CONTENT: CoachExerciseSeed[] = [
  // ── presente ──────────────────────────────────────────────────────────────
  {
    tense: "presente",
    verbInfinitive: "parlare",
    person: "1s",
    type: "single_word",
    prompt: "io ___ (parlare)",
    order: 1,
    acceptedVariants: ["parlo"],
    wrongVariants: [
      { variant: "parla", category: "wrong_ending" },
      { variant: "parllo", category: "typo" },
    ],
  },
  {
    tense: "presente",
    verbInfinitive: "mangiare",
    person: "1s",
    type: "full_sentence",
    prompt: "Ogni giorno io ___ la pasta. (mangiare)",
    order: 2,
    acceptedVariants: ["mangio"],
    wrongVariants: [
      { variant: "mangia", category: "wrong_ending" },
      { variant: "magio", category: "typo" },
    ],
  },

  // ── imperfetto ────────────────────────────────────────────────────────────
  {
    tense: "imperfetto",
    verbInfinitive: "parlare",
    person: "1s",
    type: "single_word",
    prompt: "io ___ (parlare)",
    order: 1,
    acceptedVariants: ["parlavo"],
    wrongVariants: [
      { variant: "parlava", category: "wrong_ending" },
      { variant: "parlavoo", category: "typo" },
    ],
  },
  {
    tense: "imperfetto",
    verbInfinitive: "mangiare",
    person: "1s",
    type: "full_sentence",
    prompt: "Da bambino, io ___ sempre la pasta. (mangiare)",
    order: 2,
    acceptedVariants: ["mangiavo"],
    wrongVariants: [
      { variant: "mangiava", category: "wrong_ending" },
      { variant: "mangiavvo", category: "typo" },
    ],
  },

  // ── passato_remoto ────────────────────────────────────────────────────────
  {
    tense: "passato_remoto",
    verbInfinitive: "parlare",
    person: "1s",
    type: "single_word",
    prompt: "io ___ (parlare)",
    order: 1,
    acceptedVariants: ["parlai"],
    wrongVariants: [
      { variant: "parlò", category: "wrong_ending" },
      { variant: "parlaii", category: "typo" },
    ],
  },
  {
    tense: "passato_remoto",
    verbInfinitive: "fare",
    person: "3s",
    type: "full_sentence",
    prompt: "Ieri lui ___ i compiti. (fare)",
    order: 2,
    acceptedVariants: ["fece"],
    wrongVariants: [
      { variant: "facette", category: "wrong_stem_irregular" },
      { variant: "fecce", category: "typo" },
    ],
  },

  // ── futuro_semplice ───────────────────────────────────────────────────────
  {
    tense: "futuro_semplice",
    verbInfinitive: "parlare",
    person: "1s",
    type: "single_word",
    prompt: "io ___ (parlare)",
    order: 1,
    acceptedVariants: ["parlerò"],
    wrongVariants: [
      { variant: "parlerà", category: "wrong_ending" },
      { variant: "parlerro", category: "typo" },
    ],
  },
  {
    tense: "futuro_semplice",
    verbInfinitive: "andare",
    person: "1p",
    type: "full_sentence",
    prompt: "Domani noi ___ al mare. (andare)",
    order: 2,
    acceptedVariants: ["andremo"],
    wrongVariants: [
      { variant: "anderemo", category: "wrong_stem_irregular" },
      { variant: "andreemo", category: "typo" },
    ],
  },

  // ── passato_prossimo (compound tense, AC-04b) ───────────────────────────────
  {
    tense: "passato_prossimo",
    verbInfinitive: "credere",
    person: "1s",
    type: "single_word",
    prompt: "io ___ (credere)",
    order: 1,
    acceptedVariants: ["ho creduto"],
    wrongVariants: [
      { variant: "sono creduto", category: "wrong_auxiliary_agreement" },
      { variant: "ho creduo", category: "typo" },
    ],
  },
  {
    tense: "passato_prossimo",
    verbInfinitive: "andare",
    person: "3s",
    type: "full_sentence",
    prompt: "Ieri Maria ___ al cinema. (andare)",
    order: 2,
    acceptedVariants: ["è andata"],
    wrongVariants: [
      // wrong auxiliary (andare takes essere, not avere)
      { variant: "ha andato", category: "wrong_auxiliary_agreement" },
      // wrong participle agreement (masculine form for a feminine subject)
      { variant: "è andato", category: "wrong_auxiliary_agreement" },
      { variant: "è andatta", category: "typo" },
    ],
  },

  // ── condizionale_presente ────────────────────────────────────────────────
  {
    tense: "condizionale_presente",
    verbInfinitive: "parlare",
    person: "1s",
    type: "single_word",
    prompt: "io ___ (parlare)",
    order: 1,
    acceptedVariants: ["parlerei"],
    wrongVariants: [
      { variant: "parlerebbe", category: "wrong_ending" },
      { variant: "parlerrei", category: "typo" },
    ],
  },
  {
    tense: "condizionale_presente",
    verbInfinitive: "volere",
    person: "1s",
    type: "full_sentence",
    prompt: "Io ___ un caffè, per favore. (volere)",
    order: 2,
    acceptedVariants: ["vorrei"],
    wrongVariants: [
      { variant: "volerei", category: "wrong_stem_irregular" },
      { variant: "vorreri", category: "typo" },
    ],
  },

  // ── congiuntivo_presente ──────────────────────────────────────────────────
  {
    tense: "congiuntivo_presente",
    verbInfinitive: "parlare",
    person: "1s",
    type: "single_word",
    prompt: "che io ___ (parlare)",
    order: 1,
    acceptedVariants: ["parli"],
    wrongVariants: [
      { variant: "parla", category: "wrong_ending" },
      { variant: "parlii", category: "typo" },
    ],
  },
  {
    tense: "congiuntivo_presente",
    verbInfinitive: "essere",
    person: "3s",
    type: "full_sentence",
    prompt: "Penso che lui ___ stanco. (essere)",
    order: 2,
    acceptedVariants: ["sia"],
    wrongVariants: [
      { variant: "essa", category: "wrong_stem_irregular" },
      { variant: "siia", category: "typo" },
    ],
  },

  // ── congiuntivo_imperfetto ───────────────────────────────────────────────
  {
    tense: "congiuntivo_imperfetto",
    verbInfinitive: "parlare",
    person: "1s",
    type: "single_word",
    prompt: "se io ___ (parlare)",
    order: 1,
    acceptedVariants: ["parlassi"],
    wrongVariants: [
      { variant: "parlasse", category: "wrong_ending" },
      { variant: "parlassei", category: "typo" },
    ],
  },
  {
    tense: "congiuntivo_imperfetto",
    verbInfinitive: "essere",
    person: "1s",
    type: "full_sentence",
    prompt: "Se io ___ ricco, viaggerei di più. (essere)",
    order: 2,
    acceptedVariants: ["fossi"],
    wrongVariants: [
      { variant: "essessi", category: "wrong_stem_irregular" },
      { variant: "fossei", category: "typo" },
    ],
  },
];

/**
 * Inserts `COACH_CONTENT` into `coach_exercises` / `coach_accepted_variants` /
 * `coach_wrong_variants`, guarded by the same `count(*) === 0` idempotent pattern
 * `seed.ts` already uses for `verbs`/`gameLevels` — a no-op (returns `{ inserted: 0 }`)
 * when coach content has already been seeded.
 *
 * Verb ids are resolved by infinitive against the already-seeded `verbs` table (same lookup
 * `seed.ts` builds for `materializeIrregular`'s rows); a dataset entry referencing a verb that
 * hasn't been seeded yet is a seed-ordering bug, so it throws rather than silently skipping.
 */
export function seedCoachContent(db: CoachDb): { inserted: number } {
  const existing = db.select({ c: sql<number>`count(*)` }).from(coachExercises).get();
  if ((existing?.c ?? 0) > 0) {
    return { inserted: 0 };
  }

  const idByInfinitive = new Map(
    db
      .select({ id: verbs.id, infinitive: verbs.infinitive })
      .from(verbs)
      .all()
      .map((r) => [r.infinitive, r.id] as const)
  );

  let inserted = 0;
  for (const entry of COACH_CONTENT) {
    const verbId = idByInfinitive.get(entry.verbInfinitive);
    if (verbId === undefined) {
      throw new Error(
        `coach-content-dataset: unknown verb "${entry.verbInfinitive}" — seed verbs before coach content`
      );
    }

    const [exercise] = db
      .insert(coachExercises)
      .values({
        tense: entry.tense,
        verbId,
        person: entry.person,
        type: entry.type,
        prompt: entry.prompt,
        order: entry.order,
      })
      .returning()
      .all();

    if (entry.acceptedVariants.length > 0) {
      db.insert(coachAcceptedVariants)
        .values(entry.acceptedVariants.map((variant) => ({ exerciseId: exercise.id, variant })))
        .run();
    }

    if (entry.wrongVariants.length > 0) {
      db.insert(coachWrongVariants)
        .values(
          entry.wrongVariants.map((w) => ({
            exerciseId: exercise.id,
            variant: w.variant,
            category: w.category,
          }))
        )
        .run();
    }

    inserted++;
  }

  return { inserted };
}
