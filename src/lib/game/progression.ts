import { differenceInCalendarDays, startOfDay } from "date-fns";

/**
 * Pure progression math: the XP curve, streak transitions, and unlock rules.
 * (DB writes live in ./persist.ts.)
 */

/** Player level from total XP. level 1 at 0xp, 2 at 50, 3 at 200, 4 at 450 ... */
export function levelFromXp(xp: number): number {
  return Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
}

/** Total XP required to reach a given player level. */
export function xpForLevel(level: number): number {
  return 50 * (level - 1) ** 2;
}

/** Progress (0-100) toward the next player level. */
export function xpProgressPct(xp: number): number {
  const lvl = levelFromXp(xp);
  const base = xpForLevel(lvl);
  const next = xpForLevel(lvl + 1);
  if (next === base) return 100;
  return Math.round(((xp - base) / (next - base)) * 100);
}

/**
 * Daily streak transition. Same calendar day → unchanged; the next day → +1; a gap → reset to 1.
 */
export function updateStreak(
  lastPlayedAt: string | null,
  streak: number,
  now: Date
): number {
  if (!lastPlayedAt) return 1;
  const diff = differenceInCalendarDays(startOfDay(now), startOfDay(new Date(lastPlayedAt)));
  if (diff <= 0) return streak || 1;
  if (diff === 1) return streak + 1;
  return 1;
}

/** A level is unlocked when the player has enough XP and earned ≥1 star on the previous level. */
export function isLevelUnlocked(
  level: { order: number; requiredXp: number },
  userXp: number,
  prevStars: number
): boolean {
  if (userXp < level.requiredXp) return false;
  return level.order === 1 || prevStars >= 1;
}
