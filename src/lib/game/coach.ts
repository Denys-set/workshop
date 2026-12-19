import { eq } from "drizzle-orm";
import { db as defaultDb } from "@/db";
import { gameLevels, levelResults, type GameLevel, type User } from "@/db/schema";
import { TENSE_LABELS } from "@/lib/conjugation/types";
import type { CoachDb } from "./coach-repo";
import { getFirstExerciseForTense } from "./coach-repo";
import { getGrammar, type GrammarContent } from "./grammar";
import { isLevelUnlocked } from "./progression";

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

  // AC-07: same keyed entries in grammar.ts as the per-level intro — same tense/verbGroup.
  const grammar = getGrammar({
    title: earliest.level.title,
    tense: earliest.level.tense,
    verbGroup: earliest.level.verbGroup,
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
