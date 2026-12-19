---
id: T3
title: "Drizzle queries for coach content + grading (coach-repo.ts)"
layer: "infra"
deps: ["T1"]
blocks: ["T4", "T5"]
acs: []
files_hint: ["src/lib/game/coach-repo.ts"]
owner: "Denys Kubrakov"
estimate: "M"
context_budget: "S"
status: "todo"
step: ""
---

# T3 — Drizzle queries for coach content + grading (coach-repo.ts)

## Place in the sequence

- **Blocked by:** T1 — schema + migrations must exist first. **Blocks:** T4 — `getCoachContent` app
  composition, T5 — `gradeCoachAnswer` app composition (both call these queries). **Wave:** 2.
- **Lane:** own lane — new file, no overlap with T1's `schema.ts`/`drizzle/` or T2's
  `coach-classify.ts`.

## Why (user story)

> (No single US — this is the data-access layer every US-01..04 flow reads through.)

This task is the set of indexed Drizzle reads the app layer (T4 content-fetch, T5 grading) composes
into the two API responses — it holds no business logic (unlock checks, classification precedence),
only queries.

## Inlined context

> Layered-by-folder, no DI container, matching the repo's existing style: route handlers
> (`src/app/`) call directly into domain/app libs (`src/lib/game/`), which call directly into the
> Drizzle singleton (`src/db/`). Grammar coach extends this same layering rather than introducing a
> new one.
>
> — `sad.md §5, Building block view, abridged` · full text: [sad.md](../sad.md)

> **Hard rule:** accepted-answer lists and mistake-category rules are never shipped to the client.
>
> — `sad.md §1, Top-3 quality goals QG-2, abridged` · full text: [sad.md](../sad.md)

## Data delta

No DB changes — reads only, against the tables T1 created.

| Column | Type | Constraints | Change |
|---|---|---|---|
| `coach_exercises.tense`, `.order`, `.id`, `.type`, `.person`, `.prompt` | — | indexed on `(tense, order)` | read-only |
| `coach_accepted_variants.exercise_id`, `.variant` | — | indexed on `exercise_id` | read-only |
| `coach_wrong_variants.exercise_id`, `.variant`, `.category` | — | indexed on `exercise_id` | read-only |

— `data-model.md §Indexes, abridged` · full text: [data-model.md](../data-model.md)

## API contract

Internal — no API surface. Called only by `coach.ts` (T4).

## Acceptance criteria

<!-- No AC of its own — pure query layer feeding T4, which owns AC-01..AC-07's observable behaviour. -->

## Checklist

- [ ] `src/lib/game/coach-repo.ts`:
      `getExerciseByTenseAndOrder(db, tense, order)` → first `coach_exercises` row for that
      `(tense, order)` or beyond (the "next exercise" pick, ordered by `order` ascending), using the
      `coach_exercises_tense_order_idx` index.
- [ ] `getFirstExerciseForTense(db, tense)` → the lowest-`order` `coach_exercises` row for a tense
      (used when opening the coach fresh), or `null` if none authored yet (AC-01 "no exercises yet"
      edge case → `practiceAvailable: false`).
- [ ] `getAcceptedVariants(db, exerciseId)` → `coach_accepted_variants` rows for that exercise.
- [ ] `getWrongVariants(db, exerciseId)` → `coach_wrong_variants` rows (`variant`, `category`) for
      that exercise.
- [ ] `getExerciseById(db, exerciseId)` → the `coach_exercises` row, or `null` (404 case for a
      stale/tampered `exerciseId`, T6).
- [ ] Every function takes the Drizzle db handle as a parameter (matching repo convention of a
      singleton import from `src/db`) — no business logic, no unlock checks, no classification.

## Edge cases

| Case | Behaviour |
|---|---|
| Tense has zero authored `coach_exercises` rows | `getFirstExerciseForTense` returns `null` |
| `getExerciseByTenseAndOrder` called past the last `order` for a tense | returns `null` (session is "exhausted", per ux-flows.md SCR-02 exit note) |
| `exerciseId` doesn't exist | `getExerciseById` returns `null` |

## Definition of Done

- [ ] Unit tests (Vitest, inline literals) for each query function against a seeded in-memory/test
      DB: happy path + the "no rows" edge cases above.
- [ ] every Hard Rule inlined above still holds (no accepted/wrong-variant data combined into a
      single payload shape here — that discipline belongs to T4/T5/T6, but this layer doesn't
      pre-emptively defeat it either)
- [ ] lint + vet clean
