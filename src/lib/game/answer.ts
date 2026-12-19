/**
 * Answer normalization and grading. Pure — no React, no DB.
 *
 * The game accepts accent-less typing (so it is playable on any keyboard) but can still tell
 * whether the accents were perfect, so the UI can gently correct orthography. A "strict" mode
 * (from user settings) requires the accents to be exactly right.
 */

/** Lowercase, trim, collapse spaces, and strip diacritics for an accent-insensitive compare. */
export function normalizeAnswer(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[’`´]/g, "'")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, ""); // drop combining accent marks
}

/** Lowercase/trim/collapse but KEEP accents — the exact-orthography form. */
function canonicalWithAccents(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ").replace(/[’`´]/g, "'");
}

export interface Grade {
  correct: boolean;
  expected: string;
  accentPerfect: boolean;
}

/**
 * Grade a typed answer against the expected form.
 * - lenient (default): correct if the accent-insensitive forms match.
 * - strict: correct only if the accents are also exactly right.
 */
export function gradeAnswer(
  expected: string,
  userInput: string,
  opts: { strict?: boolean } = {}
): Grade {
  const accentPerfect =
    canonicalWithAccents(expected) === canonicalWithAccents(userInput);
  const lenientMatch = normalizeAnswer(expected) === normalizeAnswer(userInput);
  const correct = opts.strict ? accentPerfect : lenientMatch;
  return { correct, expected, accentPerfect };
}
