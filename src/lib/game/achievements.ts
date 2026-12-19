import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { achievements, levelResults, userProgress, users, verbs } from "@/db/schema";

export interface AchievementDef {
  key: string;
  title: string;
  description: string;
  test: (s: PlayerStats) => boolean;
}

export interface PlayerStats {
  correctTotal: number;
  streak: number;
  bestCombo: number;
  perfectLevels: number;
  threeStarLevels: number;
  levelsWon: number;
  masteredIrregulars: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { key: "first_win", title: "Primo passo", description: "Finish your first level.", test: (s) => s.levelsWon >= 1 },
  { key: "combo_10", title: "In fiamme", description: "Hit a 10-answer combo.", test: (s) => s.bestCombo >= 10 },
  { key: "perfect_level", title: "Perfetto", description: "Finish a level with 100% accuracy.", test: (s) => s.perfectLevels >= 1 },
  { key: "hundred_correct", title: "Centurione", description: "Answer 100 questions correctly.", test: (s) => s.correctTotal >= 100 },
  { key: "streak_7", title: "Settimana", description: "Keep a 7-day streak.", test: (s) => s.streak >= 7 },
  { key: "streak_30", title: "Mese di fuoco", description: "Keep a 30-day streak.", test: (s) => s.streak >= 30 },
  { key: "three_star_5", title: "Stelle", description: "Earn 3 stars on 5 levels.", test: (s) => s.threeStarLevels >= 5 },
  { key: "irregular_slayer", title: "Dominatore", description: "Master 10 irregular verb forms.", test: (s) => s.masteredIrregulars >= 10 },
];

export function computeStats(userId: number): PlayerStats {
  const user = db.select().from(users).where(eq(users.id, userId)).get();
  const correctAgg = db
    .select({ total: sql<number>`coalesce(sum(${userProgress.correctCount}), 0)` })
    .from(userProgress)
    .where(eq(userProgress.userId, userId))
    .get();
  const results = db.select().from(levelResults).where(eq(levelResults.userId, userId)).all();
  const masteredIrregulars =
    db
      .select({ c: sql<number>`count(*)` })
      .from(userProgress)
      .innerJoin(verbs, eq(verbs.id, userProgress.verbId))
      .where(and(eq(userProgress.userId, userId), gte(userProgress.mastery, 5), eq(verbs.isIrregular, true)))
      .get()?.c ?? 0;

  return {
    correctTotal: correctAgg?.total ?? 0,
    streak: user?.streakCount ?? 0,
    bestCombo: results.reduce((m, r) => Math.max(m, r.maxCombo), 0),
    perfectLevels: results.filter((r) => r.accuracy >= 1).length,
    threeStarLevels: results.filter((r) => r.stars >= 3).length,
    levelsWon: results.length,
    masteredIrregulars,
  };
}

/** Evaluate the catalog, insert newly-earned achievements, and return them (for toasts). */
export function evaluateAchievements(
  userId: number,
  now: Date
): { key: string; title: string; description: string }[] {
  const stats = computeStats(userId);
  const already = new Set(
    db.select({ key: achievements.key }).from(achievements).where(eq(achievements.userId, userId)).all().map((a) => a.key)
  );

  const newlyEarned = ACHIEVEMENTS.filter((a) => !already.has(a.key) && a.test(stats));
  for (const a of newlyEarned) {
    db.insert(achievements)
      .values({ userId, key: a.key, unlockedAt: now.toISOString() })
      .onConflictDoNothing()
      .run();
  }
  return newlyEarned.map(({ key, title, description }) => ({ key, title, description }));
}
