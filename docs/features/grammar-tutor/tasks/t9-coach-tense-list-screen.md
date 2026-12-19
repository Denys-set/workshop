---
id: T9
title: "SCR-01 Coach tense list screen (/coach)"
layer: "ui"
deps: []
blocks: ["T12"]
acs: ["AC-06"]
files_hint: ["src/app/(main)/coach/page.tsx"]
owner: "Denys Kubrakov"
estimate: "M"
context_budget: "M"
status: "done"
step: "COMMIT"
---

# T9 — SCR-01 Coach tense list screen (`/coach`)

## Place in the sequence

- **Blocked by:** none — reads only the existing `gameLevels`/`levelResults`/`progression.ts`, no
  new schema or coach-content call. **Blocks:** T12 — AppHeader nav entry (links here). **Wave:** 1
  (parallel with T1, T2).
- **Lane:** own lane — new page file.

## Why (user story)

> **As a** Player
> **I want** the coach to only show rules/tenses I've already unlocked in the level map
> **So that** I don't see spoilers for content I haven't reached — a locked tense's name and unlock
> level may still appear in the coach's tense list (matching how the existing level map already
> shows locked levels), but its rule explanation and exercises stay inaccessible until unlocked
>
> — `spec.md §4, US-05, verbatim` · full text: [spec.md](../spec.md)

This task renders the entry screen: all 8 tenses, unlocked ones selectable, locked ones showing name
+ unlock-level hint — never hidden.

## Inlined context

> SCR-01 — Coach tense list (`/coach`) · default: Player opens `/coach` (nav link). Renders all 8
> game tenses; unlocked ones are selectable rows, locked ones show name + unlock-level hint, never
> hidden (AC-06; ux-flows Flow US-05) · Components: `AppHeader`, `Card` (per-tense row, reusing the
> visual contrast already established by `map-view.tsx`'s unlocked/locked `LevelNode`), `Badge`
> ("Locked" marker), lucide `Lock` icon.
> loading: N/A — SSR server component (modeled on `src/app/map/page.tsx`): unlock state per tense is
> computed server-side before the page renders.
> empty: N/A — the tense list is the game's fixed 8-tense vocabulary; all 8 rows always render.
>
> — `screens.md §SCR-01, verbatim` · full text: [screens.md](../screens.md)

> None — all screens compose the existing `src/components/ui.tsx` primitives (`Button`, `Input`,
> `Card`, `Badge`) plus the visual patterns already established by `map-view.tsx` (locked/unlocked
> rows) and `feedback.tsx` (correct/wrong verdict card). No new primitive is introduced.
>
> — `screens.md §New components, verbatim` · full text: [screens.md](../screens.md)

**Repo convention (source code):** model this page on `src/app/map/page.tsx` — `requireUser()`,
`getAllLevels()`, walk levels computing `isLevelUnlocked` with carried `prevStars` — but roll the
per-level result up to per-tense (a tense is unlocked once its earliest `game_levels` row is
unlocked), matching T4's unlock logic exactly (same source of truth, don't duplicate the rule
differently here).

**Fallback:** insufficient or contradicted by the code → read [screens.md](../screens.md) §SCR-01 in
full and `src/app/map/page.tsx`, and follow those. Do not guess.

## Data delta

No DB changes — reads only, via the existing `gameLevels`/`levelResults` tables (same as
`src/app/map/page.tsx`), no new coach table involved.

## API contract

Internal — no API surface (SSR page, no fetch).

## Acceptance criteria

### AC-06 — authorization (list-screen half)

> **Given** a Player has not unlocked a tense in the level map
> **When** they attempt to open the grammar coach for that tense
> **Then** the system blocks access and tells the Player which level unlocks it
>
> — `spec.md §5, AC-06, abridged` · full text: [spec.md](../spec.md)

## Checklist

- [ ] `src/app/(main)/coach/page.tsx`: server component, `requireUser()`, load levels + results.
- [ ] Derive per-tense unlocked state (earliest level per tense's `unlocked` flag) across the game's
      fixed 8-tense list (`contracts/openapi.yaml` `Tense` enum).
- [ ] Render `AppHeader` + one `Card` row per tense: unlocked → `Link` to `/coach/[tense]`; locked →
      muted row with `Lock` icon + `Badge` naming the unlocking level, not clickable.
- [ ] All 8 rows always render — never filter out a locked tense.

## Edge cases

| Case | Behaviour |
|---|---|
| No levels unlocked yet (new player) | all 8 rows show as locked with their unlock-level hints |
| Unauthenticated visit | existing `requireUser()` redirect, no coach-specific handling |

## Definition of Done

- [ ] A test (or manual check) confirms all 8 tenses always render regardless of unlock state.
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
