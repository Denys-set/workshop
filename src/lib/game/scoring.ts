/**
 * Pure run scoring: combo multiplier, time bonus, hearts, stars, XP.
 * Shared by the client store (incremental, via applyAnswer) and the server (final re-validation,
 * via scoreRun) so both always agree.
 */

export const BASE_POINTS = 10;
export const TIME_BONUS_MAX = 5;
export const START_HEARTS = 5;

export interface RunState {
  score: number;
  combo: number;
  maxCombo: number;
  correct: number;
  total: number;
  hearts: number;
}

export function initRun(hearts: number = START_HEARTS): RunState {
  return { score: 0, combo: 0, maxCombo: 0, correct: 0, total: 0, hearts };
}

/** Apply one answer and return the next state (immutable). */
export function applyAnswer(s: RunState, correct: boolean, ms: number = 0): RunState {
  const total = s.total + 1;
  if (!correct) {
    return { ...s, total, combo: 0, hearts: Math.max(0, s.hearts - 1) };
  }
  const combo = s.combo + 1;
  const multiplier = 1 + Math.min(combo - 1, 9) * 0.1; // up to 1.9x at a 10-combo
  const timeBonus =
    ms > 0
      ? Math.max(0, Math.round(TIME_BONUS_MAX * (1 - Math.min(ms, 10000) / 10000)))
      : 0;
  const gained = Math.round(BASE_POINTS * multiplier) + timeBonus;
  return {
    ...s,
    total,
    correct: s.correct + 1,
    combo,
    maxCombo: Math.max(s.maxCombo, combo),
    score: s.score + gained,
  };
}

export interface RunResult {
  score: number;
  accuracy: number;
  maxCombo: number;
  stars: number;
  survived: boolean;
  xpEarned: number;
  hearts: number;
}

export function finalizeRun(s: RunState): RunResult {
  const accuracy = s.total ? s.correct / s.total : 0;
  const stars = accuracy >= 0.9 ? 3 : accuracy >= 0.7 ? 2 : accuracy >= 0.5 ? 1 : 0;
  const survived = s.hearts > 0;
  const xpEarned = s.score + stars * 10;
  return { score: s.score, accuracy, maxCombo: s.maxCombo, stars, survived, xpEarned, hearts: s.hearts };
}

/** Score a whole run from a list of answer events (used for server re-validation). */
export function scoreRun(
  events: { correct: boolean; ms?: number }[],
  hearts: number = START_HEARTS
): RunResult {
  let s = initRun(hearts);
  for (const e of events) {
    s = applyAnswer(s, e.correct, e.ms ?? 0);
    if (s.hearts <= 0) break; // run ends when hearts are gone
  }
  return finalizeRun(s);
}
