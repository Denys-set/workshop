---
id: T14
title: "Fix AC-04b \"both wrong\" classification — verb-target span, not exact full-sentence match"
layer: "app"
deps: []
blocks: []
acs: ["AC-04b"]
files_hint: ["src/lib/game/coach.ts"]
owner: "Denys Kubrakov"
estimate: "S"
context_budget: "S"
origin: "review-2026-12-19"
status: "done"
step: "COMMIT"
---

# T14 — Fix AC-04b "both wrong" classification

## Why this task exists

`review-2026-12-19.md` (stage-1, blocking) found that `gradeCoachAnswer` (`src/lib/game/coach.ts`)
derives `isVerbTarget` by requiring the submitted full-sentence answer to **exactly match** an
authored `coach_wrong_variants` row. A genuine "both wrong" answer (the conjugated verb wrong AND
another word in the sentence also wrong) produces a string that matches no single-error authored
row, so `isVerbTarget` becomes `false` and the result falls back to `"other"` — the exact downgrade
AC-04b forbids.

> **Given** a Player submits a wrong answer to a full-sentence exercise
> **When** the system classifies the mistake
> **Then** [...] When both the conjugated verb and another word in the sentence are wrong, AC-04's
> starter-category precedence still applies to the verb error — the system does not downgrade to
> "other" because of the additional non-verb mismatch.
>
> — `spec.md §5, AC-04b, verbatim` · full text: [spec.md](../spec.md)

## Fix shape

Do not change `src/lib/game/coach-classify.ts` (`classifyMistake`'s precedence contract is already
correct and already tested by T2 — leave it and `coach-classify.test.ts` untouched). The bug is
entirely in how `gradeCoachAnswer` (T5) derives the strings it feeds to `classifyMistake`:

- For a `single_word` exercise: unchanged — the whole answer already IS the verb target.
- For a `full_sentence` exercise: locate the verb-target **token span** — the word position(s)
  where an authored `coach_wrong_variants` row's tokens diverge from the accepted variant's tokens
  (for a compound tense this is typically two adjacent positions: auxiliary + participle). Compare
  **only that span** between the submitted answer and each wrong-variant row (and the accepted
  variant), instead of comparing the whole sentence string. This lets a verb error still be
  recognized and classified even when a different, unrelated word elsewhere in the sentence is also
  wrong — without introducing any fuzzy/edit-distance matching (spec §5 AC-04 forbids that): the
  category still comes from an exact match against an author-tagged row, just projected onto the
  verb-target position instead of the whole string.
- If no wrong-variant row yields a usable span (token-count mismatch, or no accepted variant at
  all), fall back to the previous whole-string comparison — don't crash, don't regress the cases
  that already worked.

## Acceptance criteria

### AC-04b — edge case (the "both wrong" branch specifically)

> When both the conjugated verb and another word in the sentence are wrong, AC-04's
> starter-category precedence still applies to the verb error — the system does not downgrade to
> "other" because of the additional non-verb mismatch.
>
> — `spec.md §5, AC-04b, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] `src/lib/game/coach.ts`: replace the `isVerbTarget` derivation in `gradeCoachAnswer` with the
      verb-target-span comparison described above.
- [ ] A new unit test in `coach.test.ts`, modeled on the existing AC-04/AC-04b tests in that file:
      accepted variant + one wrong-variant row tagged with a starter category, where the Player's
      submitted answer has BOTH the wrong-variant's verb-target token(s) AND an unrelated extra word
      changed — assert the result is the starter category, not `"other"`.
- [ ] Every existing `coach.test.ts` / `coach-classify.test.ts` test still passes unmodified (no
      test weakened to force green).
- [ ] `coach-classify.ts` and `coach-classify.test.ts` are untouched by this task.

## Definition of Done

- [ ] RED: the new both-wrong test fails against the current code (quotes the failing assertion).
- [ ] GREEN: the new test (and every pre-existing test in `coach.test.ts` + `coach-classify.test.ts`)
      passes.
- [ ] lint + vet clean.
