---
status: Draft
owner: "Denys Kubrakov"
reviewers: ["Tech Lead"]
updated_at: "2026-12-19"
feature_size: "M"
---

# Data model — grammar-tutor

Greenfield cut — three new tables, no change to any existing table. Conventions followed from
`docs/architecture-map.md` §Conventions + §Migrations and ADR-0001/ADR-0002 (`docs/features/grammar-tutor/adr/`):
SQLite `autoIncrement` integer PKs, no UUIDs, hard delete via `ON DELETE cascade` FKs, no `CHECK`
constraints (repo doesn't use them), `text` for all string columns, no audit columns on static
authored-content tables (matching `verbs` / `conjugations` / `game_levels`, not `users` /
`userProgress`), drizzle-kit migrations into `drizzle/`.

## ER diagram

```mermaid
erDiagram
    VERBS ||--o{ COACH_EXERCISES : "tested by"
    COACH_EXERCISES ||--o{ COACH_ACCEPTED_VARIANTS : has
    COACH_EXERCISES ||--o{ COACH_WRONG_VARIANTS : has

    VERBS {
        integer id PK
    }
    COACH_EXERCISES {
        integer id PK
        text tense
        integer verb_id FK
        text person
        text type
        text prompt
        integer order
    }
    COACH_ACCEPTED_VARIANTS {
        integer id PK
        integer exercise_id FK
        text variant
    }
    COACH_WRONG_VARIANTS {
        integer id PK
        integer exercise_id FK
        text variant
        text category
    }
```

## Entities

**Aggregate root:** `coach_exercises` (ADR-0001). `coach_accepted_variants` and
`coach_wrong_variants` are children, each scoped to exactly one exercise.

### `coach_exercises`

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | integer | PK, `AUTOINCREMENT` | matches repo's PK convention everywhere |
| `tense` | text | NOT NULL | the same key value `game_levels.tense` / the `/api/coach/[tense]` route use — no separate `mood` column, since the repo's existing tense strings (e.g. `condizionale_presente`) already encode mood uniquely |
| `verb_id` | integer | NOT NULL, FK → `verbs(id)` ON DELETE cascade | indexed below |
| `person` | text | NOT NULL | e.g. `1s`..`3p` — which conjugated form (AC-04b: for a compound tense, auxiliary+participle together count as this one target) the exercise tests |
| `type` | text | NOT NULL | `single_word` \| `full_sentence` (AC-02 / AC-03); app-layer Zod validation, no DB `CHECK` (repo doesn't use them) |
| `prompt` | text | NOT NULL | the question text shown to the Player (single word blank, or full sentence with a blank) |
| `order` | integer | NOT NULL | author-fixed sequence within a tense — deterministic "next exercise" pick (confirmed with user: fixed order, not random, to keep the §6 pre-ship QA sweep reproducible) |

**Access patterns:** "open coach for a tense" / "advance to next exercise" (sad.md §6 flows 1+2)
→ index on `(tense, order)`.
**Constraints:** UNIQUE on `(tense, order)` (also serves as the ordering index); FK → `verbs(id)`.

### `coach_accepted_variants`

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | integer | PK, `AUTOINCREMENT` | |
| `exercise_id` | integer | NOT NULL, FK → `coach_exercises(id)` ON DELETE cascade | indexed below |
| `variant` | text | NOT NULL | one author-curated exact accepted-answer string (AC-02/AC-03); never serialized to any client response (ADR-0002) |

**Aggregate root:** `coach_exercises`.
**Access patterns:** "grade submitted answer — read accepted variants for the exercise"
(sad.md §6 flow 2) → index on `exercise_id`.
**Constraints:** FK → `coach_exercises(id)`.

### `coach_wrong_variants`

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | integer | PK, `AUTOINCREMENT` | |
| `exercise_id` | integer | NOT NULL, FK → `coach_exercises(id)` ON DELETE cascade | indexed below |
| `variant` | text | NOT NULL | an author-tagged wrong-answer string |
| `category` | text | NOT NULL | one of the four starter categories (`wrong_ending` \| `wrong_stem_irregular` \| `wrong_auxiliary_agreement` \| `typo`, spec §8 default) — the "other" fallback (AC-05) is never stored here, it's the absence of a matching row; app-layer precedence logic (AC-04) applies when more than one row could match, no DB `CHECK` |

**Aggregate root:** `coach_exercises`.
**Access patterns:** "grade submitted answer — read wrong variants + categories for the exercise"
(sad.md §6 flow 2) → index on `exercise_id`.
**Constraints:** FK → `coach_exercises(id)`.

## Indexes

| Index | Columns | Query it serves |
|---|---|---|
| `coach_exercises_tense_order_idx` (UNIQUE) | `coach_exercises(tense, order)` | Flow 1 "reads rule explanation + next exercise prompt"; Flow 2's "advance to next exercise" |
| `coach_exercises_verb_id_idx` | `coach_exercises(verb_id)` | FK-index safety rule (no concrete standalone query yet) |
| `coach_accepted_variants_exercise_id_idx` | `coach_accepted_variants(exercise_id)` | Flow 2 "reads accepted + wrong-variant rows for the exercise" (accepted half) |
| `coach_wrong_variants_exercise_id_idx` | `coach_wrong_variants(exercise_id)` | Flow 2 "reads accepted + wrong-variant rows for the exercise" (wrong-variant half) |

## Test fixtures

No factory/builder library exists in this repo — tests use inline object literals colocated with
the test file (e.g. `src/lib/conjugation/rules.test.ts`, `src/lib/game/engine.test.ts`). `implement`
should follow the same pattern for `coach.ts` tests: inline `coach_exercises` /
`coach_accepted_variants` / `coach_wrong_variants` row literals per test, not a new factory module.

## Open items (not resolved here — see sad.md §11 / spec.md §8)

- Real authored content (actual exercises, accepted variants, wrong variants + categories) is not
  seeded by this pass — spec §8 leaves the exact v1 mistake-category labels and tense/topic
  coverage as open questions owned by Denys Kubrakov, due before `sdd:tasks`. Seeding real content
  before those are resolved would bake in a guess. When resolved, content seeding follows the
  "lookup data" bucket (a migration with `ON CONFLICT DO NOTHING`, same as the rest of this repo's
  authored tables) — not sketched here to avoid inventing placeholder grammar content.
