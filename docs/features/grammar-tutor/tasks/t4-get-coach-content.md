---
id: T4
title: "coach.ts: getCoachContent(tense, user) — unlock check + rule explanation + next exercise prompt"
layer: "app"
deps: ["T3"]
blocks: ["T6", "T11"]
acs: ["AC-01", "AC-06", "AC-07"]
files_hint: ["src/lib/game/coach.ts"]
owner: "Denys Kubrakov"
estimate: "M"
context_budget: "M"
status: "done"
step: "COMMIT"
---

# T4 — coach.ts: getCoachContent(tense, user) — unlock check + rule explanation + next exercise prompt

## Place in the sequence

- **Blocked by:** T3 — needs `coach-repo.ts` queries. **Blocks:** T6 — GET route (calls this), T11 —
  SCR-02 page shell (calls this for SSR). **Wave:** 3.
- **Lane:** shares `src/lib/game/coach.ts` with T5 (`gradeCoachAnswer`) — both land in the same
  file, serialized with T5 (same `files_hint`).

## Why (user story)

> **As a** Player
> **I want** to review a grammar rule/tense I've already unlocked
> **So that** I can revisit it without replaying a level
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

This task is the full server-side composition behind opening the coach: reuse the existing
per-level unlock check, then return the rule explanation (from `grammar.ts`) plus the next exercise
prompt (from `coach-repo.ts`) — or a blocked response if the tense isn't unlocked.

## Inlined context

> Player->>Webapp: opens coach for a tense
> Webapp->>Gamelib: fetch coach content for tense
> Gamelib->>Sqlite: reads unlock state for the tense
> alt tense not unlocked
>     Gamelib-->>Webapp: access blocked, unlock-level hint
>     Webapp-->>Player: shows which level unlocks it
> else tense unlocked
>     Gamelib->>Sqlite: reads rule explanation (grammar.ts) + next exercise prompt
>     Sqlite-->>Gamelib: rule content + prompt (no accepted/wrong variants)
>     Gamelib-->>Webapp: rule explanation + exercise prompt
>     Webapp-->>Player: renders rule + exercise
> end
>
> — `sad.md §6, "Open the coach for a tense", verbatim` · full text: [sad.md](../sad.md)

> the coach's unlock check reuses the exact per-tense flag the level map already computes (no new
> permission model)
>
> — `sad.md §8, Crosscutting concepts — Authentication/Authorization, abridged` · full text: [sad.md](../sad.md)

> **Hard rule:** both the coach and the per-level intro render the rule explanation from the exact
> same keyed entries in `grammar.ts` (no duplication, no separate content copies that could diverge).
>
> — `spec.md §5, AC-07, abridged` · full text: [spec.md](../spec.md)

**Repo convention (source code, not an upstream doc):** per-tense unlock does not exist as a
standalone flag today — `src/app/map/page.tsx` derives per-*level* `unlocked` by walking
`getAllLevels()` in order with `isLevelUnlocked(lvl, user.xp, prevStars)` from
`src/lib/game/progression.ts`, carrying `prevStars` from the previous iteration. "Tense unlocked" =
the earliest `game_levels` row whose `tense` matches is `unlocked` in that same walk — this task
replicates that walk (or factors it into a small shared helper) rather than inventing a new concept,
per spec §1 ("no new unlock concept or data is introduced; AC-01/AC-06 gate on that existing flag").

**Fallback:** insufficient or contradicted by the code → read [spec.md](../spec.md) §1/§5,
[sad.md](../sad.md) §6 "Open the coach for a tense" in full, and `src/app/map/page.tsx` +
`src/lib/game/progression.ts`, and follow those. Do not guess.

## Data delta

No DB changes — reads only, via `coach-repo.ts` (T3) + existing `gameLevels`/`levelResults` tables.

## API contract

- `GET /api/coach/{tense}` → `200 CoachContent` (`{ tense, grammar, practiceAvailable,
  nextExercise }`) · errors: `403 coach.tense_locked` (`{ unlocksAtLevelId }`), `404
  coach.tense_not_found`.
- This task implements the function the T6 route handler calls; it returns a plain object/discriminated
  result, not a `NextResponse` — serialization is T6's job.

— `contracts/openapi.yaml, operationId getCoachContent, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-01 — happy path

> **Given** a Player has unlocked a tense in the level map
> **When** they open the grammar coach for that tense
> **Then** the system shows the rule explanation sourced from the same content as the per-level intro
> — if the tense is unlocked but has no authored exercises yet, the coach still shows the rule
> explanation, with practice marked as not yet available, rather than hiding the tense or erroring
>
> — `spec.md §5, AC-01, verbatim` · full text: [spec.md](../spec.md)

### AC-06 — authorization

> **Given** a Player has not unlocked a tense in the level map
> **When** they attempt to open the grammar coach for that tense
> **Then** the system blocks access and tells the Player which level unlocks it — the unlock check
> is enforced server-side on every request that fetches coach content or grades an exercise for that
> tense, not only on opening the screen, consistent with AC-02's server-authoritative grading
>
> — `spec.md §5, AC-06, verbatim` · full text: [spec.md](../spec.md)

### AC-07 — cross-context

> **Given** the per-level grammar intro content for a tense is corrected
> **When** a Player later opens the coach for that same tense
> **Then** it reflects the same corrected content — both the coach and the per-level intro render
> the rule explanation from the exact same keyed entries in grammar.ts (no duplication, no separate
> content copies that could diverge)
>
> — `spec.md §5, AC-07, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] `src/lib/game/coach.ts`: `getCoachContent(tense, user)` — compute per-tense unlock (via the
      shared level-walk, see Inlined context); if locked, return `{ kind: "locked", unlocksAtLevelId
      }`.
- [ ] If unlocked: call `getGrammar()` from the existing `src/lib/game/grammar.ts` (AC-07 — same
      module, no copy) keyed on the tense/verbGroup the per-level intro already uses for that tense.
- [ ] If the tense string isn't one of the game's fixed `Tense` enum values, return `{ kind:
      "not_found" }` (404 case).
- [ ] Call `getFirstExerciseForTense` (T3) for the next exercise prompt; if `null`, set
      `practiceAvailable: false` and `nextExercise: null` rather than erroring (AC-01 edge case).
- [ ] Return shape matches `CoachContent` (`tense`, `grammar`, `practiceAvailable`, `nextExercise`)
      — never includes `coach_accepted_variants`/`coach_wrong_variants` fields.

## Edge cases

| Case | Behaviour |
|---|---|
| Tense unlocked, zero authored exercises | `practiceAvailable: false`, `nextExercise: null`, rule explanation still shown |
| Tense not unlocked | `{ kind: "locked", unlocksAtLevelId }` — never the rule or exercise content |
| Unknown tense string | `{ kind: "not_found" }` |
| `grammar.ts` has no entry for the tense/verbGroup combo (`getGrammar` returns `null`) | treat as `not_found` — do not render an empty rule card |

## Definition of Done

- [ ] Unit tests (Vitest) for: unlocked+exercises, unlocked+no-exercises (AC-01 edge), locked
      (AC-06), unknown tense (404), and an assertion that the returned object never contains
      `variant`/`category`/accepted/wrong fields (QG-2).
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
