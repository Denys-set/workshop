import { addDays, addMinutes } from "date-fns";

/**
 * SM-2-lite spaced repetition, per (user, verb, tense, person) item.
 * Correct answers grow the interval (and mastery); wrong answers reset mastery and schedule a
 * near-term review so the player sees the item again soon.
 */

export interface SrsState {
  mastery: number; // 0..5
  ease: number; // 1.3..3.0
  intervalDays: number;
  nextReviewAt: string | null; // ISO; null = brand new / due now
  correctCount: number;
  wrongCount: number;
}

export const NEW_ITEM: SrsState = {
  mastery: 0,
  ease: 2.5,
  intervalDays: 0,
  nextReviewAt: null,
  correctCount: 0,
  wrongCount: 0,
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function updateSrs(prev: SrsState, correct: boolean, now: Date): SrsState {
  if (!correct) {
    return {
      mastery: 0,
      ease: clamp(prev.ease - 0.2, 1.3, 3.0),
      intervalDays: 0,
      nextReviewAt: addMinutes(now, 10).toISOString(), // near-term review
      correctCount: prev.correctCount,
      wrongCount: prev.wrongCount + 1,
    };
  }

  const mastery = Math.min(5, prev.mastery + 1);
  const ease = clamp(prev.ease + 0.1, 1.3, 3.0);
  let intervalDays: number;
  if (mastery <= 1) intervalDays = 1;
  else if (mastery === 2) intervalDays = 3;
  else intervalDays = Math.max(1, Math.round((prev.intervalDays || 1) * ease));

  return {
    mastery,
    ease,
    intervalDays,
    nextReviewAt: addDays(now, intervalDays).toISOString(),
    correctCount: prev.correctCount + 1,
    wrongCount: prev.wrongCount,
  };
}

/** An item is due if it has never been scheduled or its next review time has passed. */
export function isDue(s: Pick<SrsState, "nextReviewAt">, now: Date): boolean {
  return !s.nextReviewAt || new Date(s.nextReviewAt) <= now;
}
