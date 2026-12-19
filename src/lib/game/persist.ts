import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { levelResults, userProgress, users, type User } from "@/db/schema";
import { levelFromXp, updateStreak } from "./progression";
import type { RunResult } from "./scoring";
import { NEW_ITEM, updateSrs, type SrsState } from "./srs";

export interface GradedAnswer {
  verbId: number;
  mood: string;
  tense: string;
  person: string;
  correct: boolean;
}

/** Upsert the SRS state for each answered item. */
export function applyAnswersSrs(userId: number, graded: GradedAnswer[], now: Date): void {
  for (const g of graded) {
    const existing = db
      .select()
      .from(userProgress)
      .where(
        and(
          eq(userProgress.userId, userId),
          eq(userProgress.verbId, g.verbId),
          eq(userProgress.tense, g.tense),
          eq(userProgress.person, g.person)
        )
      )
      .get();

    const prev: SrsState = existing
      ? {
          mastery: existing.mastery,
          ease: existing.ease,
          intervalDays: existing.intervalDays,
          nextReviewAt: existing.nextReviewAt,
          correctCount: existing.correctCount,
          wrongCount: existing.wrongCount,
        }
      : NEW_ITEM;

    const next = updateSrs(prev, g.correct, now);

    db.insert(userProgress)
      .values({
        userId,
        verbId: g.verbId,
        tense: g.tense,
        person: g.person,
        ...next,
      })
      .onConflictDoUpdate({
        target: [userProgress.userId, userProgress.verbId, userProgress.tense, userProgress.person],
        set: { ...next },
      })
      .run();
  }
}

export interface AppliedRun {
  xpEarned: number;
  totalXp: number;
  playerLevel: number;
  streak: number;
  stars: number;
  bestStars: number;
}

/** Persist a finished level run: XP, player level, streak, hearts refill, and best result. */
export function applyRunResult(
  user: User,
  levelId: number,
  result: RunResult,
  now: Date
): AppliedRun {
  const totalXp = user.xp + result.xpEarned;
  const playerLevel = levelFromXp(totalXp);
  const streak = updateStreak(user.lastPlayedAt, user.streakCount, now);

  db.update(users)
    .set({
      xp: totalXp,
      level: playerLevel,
      streakCount: streak,
      lastPlayedAt: now.toISOString(),
      hearts: 5, // refill between runs
    })
    .where(eq(users.id, user.id))
    .run();

  const existing = db
    .select()
    .from(levelResults)
    .where(and(eq(levelResults.userId, user.id), eq(levelResults.levelId, levelId)))
    .get();

  let bestStars = result.stars;
  if (!existing) {
    db.insert(levelResults)
      .values({
        userId: user.id,
        levelId,
        score: result.score,
        accuracy: result.accuracy,
        maxCombo: result.maxCombo,
        stars: result.stars,
        finishedAt: now.toISOString(),
      })
      .run();
  } else {
    bestStars = Math.max(existing.stars, result.stars);
    if (result.score > existing.score || result.stars > existing.stars) {
      db.update(levelResults)
        .set({
          score: Math.max(existing.score, result.score),
          accuracy: Math.max(existing.accuracy, result.accuracy),
          maxCombo: Math.max(existing.maxCombo, result.maxCombo),
          stars: bestStars,
          finishedAt: now.toISOString(),
        })
        .where(eq(levelResults.id, existing.id))
        .run();
    }
  }

  return {
    xpEarned: result.xpEarned,
    totalXp,
    playerLevel,
    streak,
    stars: result.stars,
    bestStars,
  };
}
