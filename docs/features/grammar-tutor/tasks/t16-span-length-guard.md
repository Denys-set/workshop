---
id: T16
title: "Guard verb-target span projection against a token-count-mismatched submitted answer"
layer: "app"
deps: []
blocks: []
acs: ["AC-04b"]
files_hint: ["src/lib/game/coach.ts"]
owner: "Denys Kubrakov"
estimate: "XS"
context_budget: "XS"
origin: "review-2026-12-20"
status: "done"
step: "COMMIT"
---

# T16 — Guard span projection against length-divergent answers

## Why this task exists

`_review/review-2026-12-20.md` (stage-2, non-blocking but handled as "Fix now") found that T14's
`verbTargetSpan`/`projectSpan` fix for AC-04b only guards against token-count mismatches on the
*authored* `coach_wrong_variants` rows — it never checks the *submitted answer's* token count
against the accepted form's. `projectSpan` indexes the derived span positions into the submitted
answer with `tokens[i] ?? ""` and no length check. A player whose answer has a different word count
than the accepted form (an extra or missing word), but whose token at the span position happens to
equal a wrong-variant's verb token, is classified into that starter category instead of the pre-fix
(and still spec-correct) `"other"` fallback.

> **Given** a Player submits a wrong answer to a full-sentence exercise
> **When** the system classifies the mistake
> **Then** [...] When both the conjugated verb and another word in the sentence are wrong, AC-04's
> starter-category precedence still applies to the verb error — the system does not downgrade to
> "other" because of the additional non-verb mismatch.
>
> — `spec.md §5, AC-04b, verbatim` · full text: [spec.md](../spec.md)

This task does not add a new AC — it closes a gap in how T14 implements AC-04b (a length-divergent
answer was never the "both wrong, same length" case AC-04b describes; it should keep falling back to
`"other"`, not gain a new, coincidental match surface).

## Fix shape

In `gradeCoachAnswer`'s `full_sentence` branch (`src/lib/game/coach.ts`), before using the
`verbTargetSpan` result, compare the submitted (normalized) answer's token count against
`acceptedForm`'s token count. When they differ, treat `span` as `null` for this call — i.e. fall
back to the whole-string comparison, exactly as when `verbTargetSpan` itself returns `null` — rather
than letting `projectSpan` index into a shorter/longer token array. Do not touch
`src/lib/game/coach-classify.ts` or `coach-classify.test.ts`.

## Acceptance criteria

### AC-04b — length-divergent answer does not gain a coincidental match

> When both the conjugated verb and another word in the sentence are wrong, AC-04's
> starter-category precedence still applies to the verb error — the system does not downgrade to
> "other" because of the additional non-verb mismatch.
>
> — `spec.md §5, AC-04b, verbatim` · full text: [spec.md](../spec.md)

(Applied here as the inverse: an answer with a *different word count* than the accepted form is
not the AC-04b "both wrong, same length" case — it must still resolve to `"other"` unless it exactly
matches a whole-string wrong-variant row, same as pre-T14 behavior.)

## Checklist

- [ ] `src/lib/game/coach.ts`: add the token-count guard described above in the `full_sentence`
      branch of `gradeCoachAnswer`.
- [ ] A new unit test in `coach.test.ts`: accepted variant + a wrong-variant row tagged with a
      starter category, where the Player's submitted answer has a *different word count* than the
      accepted form but happens to share the wrong-variant's verb-target token at the same index —
      assert the result is `"other"`, not the starter category.
- [ ] Every existing `coach.test.ts` / `coach-classify.test.ts` test still passes unmodified (no
      test weakened to force green).
- [ ] `coach-classify.ts` and `coach-classify.test.ts` are untouched by this task.

## Definition of Done

- [ ] RED: the new length-divergent test fails against the current code (quotes the failing
      assertion).
- [ ] GREEN: the new test (and every pre-existing test in `coach.test.ts` + `coach-classify.test.ts`)
      passes.
- [ ] vet clean (`npx tsc --noEmit`). lint — unusable in this repo (no ESLint config), per T15's
      precedent; skipped with a warning, not a gate failure.
