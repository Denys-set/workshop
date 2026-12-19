import { and, asc, eq, gte } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "@/db/schema";
import { coachAcceptedVariants, coachExercises, coachWrongVariants } from "@/db/schema";

export type CoachDb = BetterSQLite3Database<typeof schema>;

/**
 * Drizzle queries for coach content + grading (read-only).
 *
 * No business logic lives here (no unlock checks, no classification precedence) — this layer
 * only exposes the indexed reads that the app layer (T4/T5/T6) composes into API responses.
 */

/** Lowest-`order` `coach_exercises` row for a tense, or `null` if none authored yet. */
export function getFirstExerciseForTense(db: CoachDb, tense: string) {
  return (
    db
      .select()
      .from(coachExercises)
      .where(eq(coachExercises.tense, tense))
      .orderBy(asc(coachExercises.order))
      .limit(1)
      .get() ?? null
  );
}

/**
 * First `coach_exercises` row at `(tense, order)` or beyond (ordered by `order` ascending),
 * using the `coach_exercises_tense_order_idx` index. `null` once the tense is exhausted.
 */
export function getExerciseByTenseAndOrder(db: CoachDb, tense: string, order: number) {
  return (
    db
      .select()
      .from(coachExercises)
      .where(and(eq(coachExercises.tense, tense), gte(coachExercises.order, order)))
      .orderBy(asc(coachExercises.order))
      .limit(1)
      .get() ?? null
  );
}

/** `coach_accepted_variants` rows for an exercise. */
export function getAcceptedVariants(db: CoachDb, exerciseId: number) {
  return db
    .select()
    .from(coachAcceptedVariants)
    .where(eq(coachAcceptedVariants.exerciseId, exerciseId))
    .all();
}

/** `coach_wrong_variants` rows (`variant`, `category`) for an exercise. */
export function getWrongVariants(db: CoachDb, exerciseId: number) {
  return db
    .select()
    .from(coachWrongVariants)
    .where(eq(coachWrongVariants.exerciseId, exerciseId))
    .all();
}

/** `coach_exercises` row by id, or `null` for a stale/tampered `exerciseId` (404 case). */
export function getExerciseById(db: CoachDb, exerciseId: number) {
  return (
    db
      .select()
      .from(coachExercises)
      .where(eq(coachExercises.id, exerciseId))
      .get() ?? null
  );
}
