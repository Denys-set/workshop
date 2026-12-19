export type MistakeCategory =
  | "wrong_ending"
  | "wrong_stem_irregular"
  | "wrong_auxiliary_agreement"
  | "typo"
  | "other";

export const CATEGORY_PRECEDENCE: MistakeCategory[] = [
  "wrong_auxiliary_agreement",
  "wrong_stem_irregular",
  "wrong_ending",
  "typo",
];

export interface WrongVariant {
  variant: string;
  category: MistakeCategory;
}

export interface MistakeTarget {
  isVerbTarget: boolean;
}

/**
 * Classifies a wrong answer into one mistake category.
 *
 * - Non-verb-target mismatches (full-sentence exercises where the error is elsewhere
 *   in the sentence, not the conjugated verb/auxiliary+participle pair) always fall
 *   back to "other".
 * - For verb-target mismatches, every author-tagged wrong-variant row whose `variant`
 *   matches the answer is collected; when none match, the result is "other"; when one
 *   or more match, the result is picked by CATEGORY_PRECEDENCE
 *   (wrong_auxiliary_agreement > wrong_stem_irregular > wrong_ending > typo).
 */
export function classifyMistake(
  answer: string,
  wrongVariants: WrongVariant[],
  target: MistakeTarget,
): MistakeCategory {
  if (!target.isVerbTarget) {
    return "other";
  }

  const matchedCategories = new Set(
    wrongVariants.filter((row) => row.variant === answer).map((row) => row.category),
  );

  if (matchedCategories.size === 0) {
    return "other";
  }

  for (const category of CATEGORY_PRECEDENCE) {
    if (matchedCategories.has(category)) {
      return category;
    }
  }

  return "other";
}
