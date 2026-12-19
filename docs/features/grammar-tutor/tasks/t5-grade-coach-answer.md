---
id: T5
title: "coach.ts: gradeCoachAnswer(tense, exerciseId, answer, user) — re-check unlock, grade, classify, reveal"
layer: "app"
deps: ["T2", "T3"]
blocks: ["T7"]
acs: ["AC-02", "AC-03", "AC-04", "AC-04b", "AC-05", "AC-06"]
files_hint: ["src/lib/game/coach.ts"]
owner: "Denys Kubrakov"
estimate: "L"
context_budget: "L"   # justified: this task is the single owner of all 6 grading-path ACs (AC-02/03/04/04b/05/06) because splitting it would fragment the one server-authoritative grading decision ADR-0002 requires stay atomic — AC-04's precedence and AC-04b's verb-target rule cannot be reviewed correctly in isolation from the unlock re-check and correct/wrong branch they sit inside.
status: "done"
step: "COMMIT"
---

# T5 — coach.ts: gradeCoachAnswer(tense, exerciseId, answer, user) — re-check unlock, grade, classify, reveal

## Place in the sequence

- **Blocked by:** T2 — needs `coach-classify.ts`'s `classifyMistake`, T3 — needs `coach-repo.ts`
  queries. **Blocks:** T7 — POST route (calls this). **Wave:** 3 (parallel with T4).
- **Lane:** shares `src/lib/game/coach.ts` with T4 — serialized with T4 (same `files_hint`).

## Why (user story)

> **As a** Player
> **I want** to answer a single-word conjugation exercise in the coach
> **So that** I can test my understanding of the rule
>
> — `spec.md §4, US-02, verbatim` · full text: [spec.md](../spec.md)

> **As a** Player
> **I want** to answer a full-sentence exercise in the coach
> **So that** I can practice the rule in context, not just an isolated form
>
> — `spec.md §4, US-03, verbatim` · full text: [spec.md](../spec.md)

This task is the full server-side grading composition: re-check the unlock state, match the answer
against accepted/wrong variants, classify a wrong answer's mistake category (via T2), and return the
verdict — never the variant lists themselves.

## Inlined context

> Player->>Webapp: submits an answer
> Webapp->>Gamelib: grade submitted answer
> Gamelib->>Sqlite: re-checks unlock state for the tense
> alt tense no longer unlocked
>     Gamelib-->>Webapp: access blocked, unlock-level hint
>     Webapp-->>Player: shows which level unlocks it
> else tense unlocked
>     Gamelib->>Sqlite: reads accepted + wrong-variant rows for the exercise
>     alt answer matches an accepted variant
>         Gamelib-->>Webapp: correct, next exercise
>     else answer matches a wrong-variant
>         Gamelib-->>Webapp: wrong, named mistake category (precedence applied), correct answer revealed
>     else answer matches no authored variant
>         Gamelib-->>Webapp: wrong, "other" fallback category, correct answer revealed
>     end
>     Webapp-->>Player: shows verdict + category (never the accepted/wrong-variant lists)
> end
>
> — `sad.md §6, "Submit an exercise answer", verbatim` · full text: [sad.md](../sad.md)

> **Hard rule:** grading (single-word and full-sentence alike) stays server-authoritative, the same
> model the rest of the game already uses, so the accepted-answer lists never ship to the client.
>
> — `spec.md §5, AC-02, abridged` · full text: [spec.md](../spec.md)

> a content route returns only the rule explanation + exercise prompt; a separate submit route
> performs the accepted/wrong-variant lookup and mistake-category classification server-side,
> returning only the verdict + category label.
>
> — `sad.md §4, strategic choice 2, abridged` · full text: [sad.md](../sad.md)

**Fallback:** insufficient or contradicted by the code → read [spec.md](../spec.md) §5 AC-02..AC-06
and [sad.md](../sad.md) §6 "Submit an exercise answer" in full, and follow those. Do not guess.

## Data delta

No DB changes — reads only, via `coach-repo.ts` (T3): `getExerciseById`, `getAcceptedVariants`,
`getWrongVariants`.

## API contract

- `POST /api/coach/{tense}/answer` → request `{ exerciseId, answer }` → `200 CoachAnswerResult`
  (`{ correct, category, revealedAnswer, nextExercise }`) · errors: `403 coach.tense_locked`,
  `404 coach.exercise_not_found`.
- `category` is `null` only when `correct: true`; one of the 4 starter categories or `"other"` when
  wrong. `revealedAnswer` is `null` when correct, otherwise an accepted variant for the exercise.
- This task implements the function T7's route handler calls; returns a plain result object, not a
  `NextResponse`.

— `contracts/openapi.yaml, operationId submitCoachAnswer, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-02 — happy path

> **Given** a Player is in the grammar coach for a tense
> **When** they submit a correct single-word conjugation answer
> **Then** the system confirms it is correct and advances to the next exercise — grading
> (single-word and full-sentence alike) stays server-authoritative, the same model the rest of the
> game already uses, so the accepted-answer lists never ship to the client
>
> — `spec.md §5, AC-02, verbatim` · full text: [spec.md](../spec.md)

### AC-03 — happy path

> **Given** a Player is doing a full-sentence exercise in the coach
> **When** they submit an answer matching one of the authored accepted variants for that sentence
> **Then** the system confirms it is correct
>
> — `spec.md §5, AC-03, verbatim` · full text: [spec.md](../spec.md)

### AC-04 — error

> **Given** a Player submits a wrong answer in the coach
> **When** the system checks it
> **Then** the system marks it wrong and names which starter mistake category applies, in plain
> language — when an answer could match more than one category, the system picks exactly one using
> this precedence: wrong auxiliary-agreement > wrong stem-irregular > wrong ending > typo, so a
> genuine grammar mistake is never mislabeled as a typo. [...] After marking an answer wrong and
> naming its category, the system reveals the correct answer and advances to the next exercise — the
> Player does not retry the same exercise.
>
> — `spec.md §5, AC-04, abridged` · full text: [spec.md](../spec.md)

### AC-04b — edge case

> **Given** a Player submits a wrong answer to a full-sentence exercise
> **When** the system classifies the mistake
> **Then** it applies the starter mistake categories only to the sentence's conjugated verb form —
> if the mismatch is elsewhere in the sentence (not the conjugated verb), the answer is marked wrong
> with the "other" fallback category rather than a starter category. For a compound tense, "the
> sentence's conjugated verb form" means the auxiliary and past participle together as one target.
>
> — `spec.md §5, AC-04b, abridged` · full text: [spec.md](../spec.md)

### AC-05 — domain invariant

> **Given** a Player's wrong answer does not cleanly map to any starter mistake category
> **When** the system explains the mistake
> **Then** the system labels it with a general "other" category rather than a bare "incorrect"
>
> — `spec.md §5, AC-05, verbatim` · full text: [spec.md](../spec.md)

### AC-06 — authorization

> **Given** a Player has not unlocked a tense in the level map
> **When** they attempt to open the grammar coach for that tense
> **Then** the system blocks access [...] the unlock check is enforced server-side on every request
> that fetches coach content or grades an exercise for that tense, not only on opening the screen
>
> — `spec.md §5, AC-06, abridged` · full text: [spec.md](../spec.md)

## Checklist

- [ ] `src/lib/game/coach.ts`: `gradeCoachAnswer(tense, exerciseId, answer, user)` — re-run the same
      per-tense unlock check T4 uses (shared helper, not duplicated); if locked, return `{ kind:
      "locked", unlocksAtLevelId }` (AC-06).
- [ ] Load the exercise via `getExerciseById` (T3); if missing or its `tense` doesn't match the path
      tense, return `{ kind: "not_found" }` (404, stale/tampered `exerciseId`).
- [ ] Load `getAcceptedVariants` (T3); if `answer` (normalized — reuse `normalizeAnswer` from
      `src/lib/game/answer.ts`, same normalization the rest of the game's grading uses) matches any,
      return `{ correct: true, category: null, revealedAnswer: null, nextExercise }` where
      `nextExercise` is the result of `getExerciseByTenseAndOrder` for `order + 1` (AC-02/AC-03).
- [ ] If no accepted match: load `getWrongVariants` (T3); determine `isVerbTarget` for a
      `single_word` exercise this is always `true` (AC-04b only applies to `full_sentence`); for
      `full_sentence`, compare where the mismatch falls against the exercise's authored verb-target
      segment (data-model `coach_exercises.person` identifies which conjugated form is the target)
      to decide `isVerbTarget`.
- [ ] Call `classifyMistake(answer, wrongVariants, { isVerbTarget })` (T2) → `category`.
- [ ] Return `{ correct: false, category, revealedAnswer: <an accepted variant>, nextExercise }` —
      `nextExercise` still advances per AC-04 ("the Player does not retry the same exercise").
- [ ] Response never includes the full accepted/wrong-variant arrays — only the single
      `revealedAnswer` string and the `category` label.

## Edge cases

| Case | Behaviour |
|---|---|
| Tense was unlocked when the screen opened, re-locked before submit | `{ kind: "locked", unlocksAtLevelId }` — identical to a direct-locked visit |
| `exerciseId` belongs to a different tense than the path `{tense}` | `{ kind: "not_found" }` |
| Last exercise in the tense, answer correct | `nextExercise: null` — screen returns to rule-only state |
| Full-sentence: verb correct, another word wrong | `isVerbTarget: false` for that mismatch → `"other"` |
| Full-sentence: verb wrong (compound tense, auxiliary only) | `isVerbTarget: true` → starter-category precedence applies |

## Definition of Done

- [ ] Unit tests (Vitest, inline literals) covering: correct single-word, correct full-sentence,
      wrong with single starter-category match, wrong with multi-category match (precedence),
      wrong with no match (`"other"`), full-sentence non-verb mismatch (`"other"`), re-locked at
      submit time (AC-06), stale `exerciseId` (404), last-exercise-in-tense (`nextExercise: null`).
- [ ] A test asserting the returned object never contains `variant`/the full accepted/wrong-variant
      arrays (QG-2 / ADR-0002).
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
