import { eq } from "drizzle-orm";
import { db as defaultDb } from "@/db";
import { gameLevels, levelResults, type GameLevel, type User } from "@/db/schema";
import { TENSE_LABELS } from "@/lib/conjugation/types";
import { normalizeAnswer } from "./answer";
import { classifyMistake, type MistakeCategory } from "./coach-classify";
import type { CoachDb } from "./coach-repo";
import {
  getAcceptedVariants,
  getExerciseById,
  getExerciseByTenseAndOrder,
  getFirstExerciseForTense,
  getWrongVariants,
} from "./coach-repo";
import { getGrammar, type GrammarContent } from "./grammar";
import { isLevelUnlocked } from "./progression";

/**
 * Shared per-tense unlock walk (AC-06): "tense unlocked" = the earliest `game_levels` row whose
 * `tense` matches is unlocked in the same walk the level map already computes. Both
 * `getCoachContent` (T4, opening the coach) and `gradeCoachAnswer` (T5, submitting an answer)
 * re-run this exact check server-side — the unlock gate is enforced on every request, not only
 * on opening the screen.
 */
type TenseUnlockResult =
  | { kind: "ok"; level: GameLevel }
  | { kind: "locked"; unlocksAtLevelId: number }
  | { kind: "not_found" };

function checkTenseUnlock(db: CoachDb, tense: string, user: User): TenseUnlockResult {
  // Replicate the per-level unlock walk (src/app/map/page.tsx / src/app/(main)/coach/page.tsx):
  // "tense unlocked" = the earliest game_levels row whose tense matches is unlocked in that walk.
  const levels = db.select().from(gameLevels).orderBy(gameLevels.order).all();
  const results = db
    .select()
    .from(levelResults)
    .where(eq(levelResults.userId, user.id))
    .all();
  const starsByLevel = new Map(results.map((r) => [r.levelId, r.stars]));

  let prevStars = 1; // level 1 has no predecessor gate
  let earliest: { level: GameLevel; unlocked: boolean } | undefined;
  for (const lvl of levels) {
    const unlocked = isLevelUnlocked(lvl, user.xp, prevStars);
    if (!earliest && lvl.tense === tense) {
      earliest = { level: lvl, unlocked };
    }
    prevStars = starsByLevel.get(lvl.id) ?? 0;
  }

  // A valid Tense enum value with zero game_levels rows for it — nothing to key the unlock
  // check or the rule explanation off of.
  if (!earliest) {
    return { kind: "not_found" };
  }

  if (!earliest.unlocked) {
    return { kind: "locked", unlocksAtLevelId: earliest.level.id };
  }

  return { kind: "ok", level: earliest.level };
}

/**
 * Server-side composition behind "open the grammar coach for a tense" (AC-01, AC-06, AC-07):
 * reuse the per-level unlock walk (same flag the level map already computes, no new permission
 * model — sad.md §8), then return the rule explanation (grammar.ts, keyed exactly like the
 * per-level intro) plus the next exercise prompt (coach-repo.ts, T3) — or a blocked/not-found
 * result, never the rule or exercise content, when the tense is locked or unknown.
 */

/** `CoachContent`'s `nextExercise` — never the accepted/wrong-variant lists (QG-2). */
export interface CoachExercisePrompt {
  exerciseId: number;
  type: string;
  person: string;
  prompt: string;
}

export type CoachContentResult =
  | {
      kind: "ok";
      tense: string;
      grammar: GrammarContent;
      practiceAvailable: boolean;
      nextExercise: CoachExercisePrompt | null;
    }
  | { kind: "locked"; unlocksAtLevelId: number }
  | { kind: "not_found" };

/**
 * `getCoachContent(tense, user)` — `db` is an injectable third parameter (defaults to the app's
 * real connection) so this composition is unit-testable the same way `coach-repo.ts` is, while
 * T6's route handler calls it with just the two documented arguments.
 */
export function getCoachContent(
  tense: string,
  user: User,
  db: CoachDb = defaultDb
): CoachContentResult {
  if (!(tense in TENSE_LABELS)) {
    return { kind: "not_found" };
  }

  const unlock = checkTenseUnlock(db, tense, user);
  if (unlock.kind !== "ok") {
    return unlock;
  }
  const level = unlock.level;

  // AC-07: same keyed entries in grammar.ts as the per-level intro — same tense/verbGroup.
  const grammar = getGrammar({
    title: level.title,
    tense: level.tense,
    verbGroup: level.verbGroup,
  });
  if (!grammar) {
    return { kind: "not_found" };
  }

  const exercise = getFirstExerciseForTense(db, tense);
  const nextExercise: CoachExercisePrompt | null = exercise
    ? {
        exerciseId: exercise.id,
        type: exercise.type,
        person: exercise.person,
        prompt: exercise.prompt,
      }
    : null;

  return {
    kind: "ok",
    tense,
    grammar,
    practiceAvailable: nextExercise !== null,
    nextExercise,
  };
}

/**
 * `CoachAnswerResult`'s success shape — never the accepted/wrong-variant lists (QG-2), only the
 * single `revealedAnswer` string and the `category` label.
 */
export type CoachAnswerResult =
  | {
      kind: "ok";
      correct: boolean;
      category: MistakeCategory | null;
      revealedAnswer: string | null;
      nextExercise: CoachExercisePrompt | null;
    }
  | { kind: "locked"; unlocksAtLevelId: number }
  | { kind: "not_found" };

/**
 * Server-side composition behind "submit an exercise answer" (AC-02..AC-06, sad.md §6): re-run
 * the same per-tense unlock walk `getCoachContent` uses (AC-06 — the gate is enforced on every
 * request, not only when the screen opens), load the exercise and reject a stale/tampered
 * `exerciseId` that doesn't belong to the path tense, then grade the normalized answer against
 * the authored accepted/wrong-variant rows (coach-repo.ts, T3) and classify a miss via
 * `classifyMistake` (coach-classify.ts, T2) — returning only the verdict, category, revealed
 * answer and next exercise, never the variant lists themselves.
 */
export function gradeCoachAnswer(
  tense: string,
  exerciseId: number,
  answer: string,
  user: User,
  db: CoachDb = defaultDb
): CoachAnswerResult {
  const unlock = checkTenseUnlock(db, tense, user);
  if (unlock.kind !== "ok") {
    return unlock;
  }

  const exercise = getExerciseById(db, exerciseId);
  if (!exercise || exercise.tense !== tense) {
    return { kind: "not_found" };
  }

  const normalizedAnswer = normalizeAnswer(answer);

  const acceptedVariants = getAcceptedVariants(db, exercise.id);
  const matchedAccepted = acceptedVariants.find(
    (v) => normalizeAnswer(v.variant) === normalizedAnswer
  );

  const nextExerciseRow = getExerciseByTenseAndOrder(db, tense, exercise.order + 1);
  const nextExercise: CoachExercisePrompt | null = nextExerciseRow
    ? {
        exerciseId: nextExerciseRow.id,
        type: nextExerciseRow.type,
        person: nextExerciseRow.person,
        prompt: nextExerciseRow.prompt,
      }
    : null;

  if (matchedAccepted) {
    return {
      kind: "ok",
      correct: true,
      category: null,
      revealedAnswer: null,
      nextExercise,
    };
  }

  // AC-04b: author-tagged wrong-variant rows only ever encode a mistake on the sentence's
  // conjugated verb target (single-word exercises ARE the verb target). When the normalized
  // answer doesn't match any wrong-variant row at all for a full-sentence exercise, the mismatch
  // is understood to be elsewhere in the sentence — classifyMistake is the single source of
  // truth for the "other" fallback, this call site only gates isVerbTarget into it.
  const wrongVariants = getWrongVariants(db, exercise.id).map((v) => ({
    variant: normalizeAnswer(v.variant),
    category: v.category as MistakeCategory,
  }));
  const isVerbTarget =
    exercise.type === "single_word" ||
    wrongVariants.some((v) => v.variant === normalizedAnswer);

  const category = classifyMistake(normalizedAnswer, wrongVariants, { isVerbTarget });

  const revealedAnswer = acceptedVariants[0]?.variant ?? null;

  return {
    kind: "ok",
    correct: false,
    category,
    revealedAnswer,
    nextExercise,
  };
}
