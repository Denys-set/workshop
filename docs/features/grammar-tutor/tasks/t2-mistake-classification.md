---
id: T2
title: "Pure mistake-category classification logic (precedence + verb-target-only rule)"
layer: "domain"
deps: []
blocks: ["T5"]
acs: ["AC-04", "AC-04b", "AC-05"]
files_hint: ["src/lib/game/coach-classify.ts"]
owner: "Denys Kubrakov"
estimate: "M"
context_budget: "M"
status: "done"
step: "COMMIT"
---

# T2 — Pure mistake-category classification logic (precedence + verb-target-only rule)

## Place in the sequence

- **Blocked by:** none. **Blocks:** T5 — `gradeCoachAnswer` app composition (calls this classifier).
  **Wave:** 1 (parallel with T1, T9).
- **Lane:** own lane — new file, no overlap with any other task's `files_hint`.

## Why (user story)

> **As a** Player
> **I want** to see which category of mistake I made when I'm wrong
> **So that** I know what specifically to fix, not just the right answer
>
> — `spec.md §4, US-04, verbatim` · full text: [spec.md](../spec.md)

This task is the pure decision logic behind that feedback: given the author-tagged wrong-variant
rows that match an answer, pick exactly one category by the fixed precedence, and for full-sentence
exercises, only classify a verb-target mismatch (else fall back to "other"). T5 (`gradeCoachAnswer`)
calls this module; it contains no DB or routing concern of its own.

## Inlined context

> The static, scoped-category approach targets exactly that gap without taking on an LLM dependency.
>
> — `spec.md §1, verbatim` · full text: [spec.md](../spec.md)

> Mistake categories are determined from author-tagged wrong-answer variants fixed at
> content-authoring time (the same authoring model as the accepted-variant lists for full-sentence
> exercises), not a runtime diff or edit-distance comparison — this is also how "typo" is detected
> without reintroducing the edit-distance grading §3 excludes.
>
> — `spec.md §5, AC-04, abridged` · full text: [spec.md](../spec.md)

> **Hard rule:** grading (single-word and full-sentence alike) stays server-authoritative, the same
> model the rest of the game already uses, so the accepted-answer lists never ship to the client.
>
> — `spec.md §5, AC-02, verbatim` · full text: [spec.md](../spec.md)

## Data delta

| Column | Type | Constraints | Change |
|---|---|---|---|
| `coach_wrong_variants.category` | text | one of `wrong_ending` \| `wrong_stem_irregular` \| `wrong_auxiliary_agreement` \| `typo` | read-only (this task takes already-looked-up rows as input, does not query the DB itself) |

— `data-model.md §Entities, table coach_wrong_variants, abridged` · full text: [data-model.md](../data-model.md)

## API contract

Internal — no API surface. This module is called by `coach.ts` (T4), never exposed directly.

## Acceptance criteria

### AC-04 — error

> **Given** a Player submits a wrong answer in the coach
> **When** the system checks it
> **Then** the system marks it wrong and names which starter mistake category applies, in plain
> language — when an answer could match more than one category, the system picks exactly one using
> this precedence: wrong auxiliary-agreement > wrong stem-irregular > wrong ending > typo, so a
> genuine grammar mistake is never mislabeled as a typo. Mistake categories are determined from
> author-tagged wrong-answer variants fixed at content-authoring time (the same authoring model as
> the accepted-variant lists for full-sentence exercises), not a runtime diff or edit-distance
> comparison — this is also how "typo" is detected without reintroducing the edit-distance grading
> §3 excludes. After marking an answer wrong and naming its category, the system reveals the correct
> answer and advances to the next exercise — the Player does not retry the same exercise.
>
> — `spec.md §5, AC-04, verbatim` · full text: [spec.md](../spec.md)

### AC-04b — edge case

> **Given** a Player submits a wrong answer to a full-sentence exercise
> **When** the system classifies the mistake
> **Then** it applies the starter mistake categories only to the sentence's conjugated verb form —
> if the mismatch is elsewhere in the sentence (not the conjugated verb), the answer is marked wrong
> with the "other" fallback category rather than a starter category. For a compound tense, "the
> sentence's conjugated verb form" means the auxiliary and past participle together as one target —
> an error in either (auxiliary choice or participle agreement/ending) is classified via AC-04's
> starter categories, not treated as a non-verb mismatch. When both the conjugated verb and another
> word in the sentence are wrong, AC-04's starter-category precedence still applies to the verb
> error — the system does not downgrade to "other" because of the additional non-verb mismatch.
>
> — `spec.md §5, AC-04b, verbatim` · full text: [spec.md](../spec.md)

### AC-05 — domain invariant

> **Given** a Player's wrong answer does not cleanly map to any starter mistake category
> **When** the system explains the mistake
> **Then** the system labels it with a general "other" category rather than a bare "incorrect" —
> every wrong answer in the coach always gets a category label, either one of the four starter
> categories or "other"
>
> — `spec.md §5, AC-05, verbatim` · full text: [spec.md](../spec.md)

**Fallback:** insufficient or contradicted by the code → read [spec.md](../spec.md) §5 in full and
follow that. Do not guess.

## Checklist

- [ ] `src/lib/game/coach-classify.ts`: define the `MistakeCategory` literal type
      (`"wrong_ending" | "wrong_stem_irregular" | "wrong_auxiliary_agreement" | "typo" | "other"`).
- [ ] `classifyMistake(answer, wrongVariants, target)` — `wrongVariants: {variant, category}[]`,
      `target: { isVerbTarget: boolean }` (whether the mismatch falls on the conjugated verb/the
      auxiliary+participle pair, computed by the caller per AC-04b) → returns one
      `MistakeCategory`. Logic: if not `isVerbTarget`, always `"other"`. Else, collect every
      `wrongVariants` row whose `variant` matches the answer; if none match, `"other"`; if one or
      more match, pick by precedence `wrong_auxiliary_agreement > wrong_stem_irregular >
      wrong_ending > typo`.
- [ ] Export a `CATEGORY_PRECEDENCE` ordered array so T4/tests can assert against it directly
      instead of re-deriving it.
- [ ] No DB import in this file — pure function, inputs passed in by the caller (keeps it testable
      without a DB and independent of T1/T3).

## Edge cases

| Case | Behaviour |
|---|---|
| Answer matches wrong-variant rows tagged both `wrong_ending` and `wrong_auxiliary_agreement` | returns `wrong_auxiliary_agreement` (precedence) |
| Answer matches no wrong-variant row, verb target | returns `"other"` |
| Full-sentence mismatch is in a non-verb word only, verb itself correct | `isVerbTarget: false` → `"other"`, never a starter category |
| Full-sentence: verb wrong AND another word wrong | `isVerbTarget: true` for the verb error → starter-category precedence still applies, not downgraded to `"other"` |
| Compound tense: auxiliary wrong, participle correct | treated as one verb target → starter category applies |

## Definition of Done

- [ ] Unit tests (Vitest, inline literals per repo convention) cover: single starter match, multiple
      starter matches (precedence), no match (`"other"`), non-verb-target mismatch (`"other"`),
      compound-tense auxiliary-only error (starter category), verb+non-verb both wrong (still
      starter category for the verb).
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
