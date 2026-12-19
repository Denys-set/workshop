---
status: draft
feature_size: "M"
tool: "code"
updated_at: "2026-12-19"
---

# Screens — grammar-tutor

> The canonical **screen manifest** — every screen in every state — produced by `screens` (between
> `api` and `tasks`) and read by `tasks` (each `ui` task cites SCR ids + states), `implement`
> (builds the screen to the declared states) and `review` (the built screen must match this).
> Downstream stages reference **only this manifest** — never the raw Figma / `.pen` file.

## Source

- **Tool:** `code` — **degradation, not a choice**: `docs/design-system.md` does not exist yet in
  this repo (no `tool` to inherit, no formal component inventory). Recommend running
  `/sdd:design-system` so future features read a real canon instead of this ad-hoc derivation.
- **File:** inline wireframes below. The "inventory" cited per state is the repo's actual, already
  de-facto-reused component set — the named exports of `src/components/ui.tsx` (`Button`, `Input`,
  `Card`, `Label`, `Progress`, `Badge`) plus the visual precedent already established by
  `src/components/map/map-view.tsx`'s locked/unlocked row pattern and
  `src/components/game/feedback.tsx`'s correct/wrong verdict card — not a name list `design-system`
  formally registered, since none exists.

## Screens

### SCR-01 — Coach tense list (`/coach`)

| State | Trigger / condition | Components (from the inventory) | Source-ref |
|---|---|---|---|
| default | Player opens `/coach` (nav link). Renders all 8 game tenses; unlocked ones are selectable rows, locked ones show name + unlock-level hint, never hidden (AC-06; ux-flows Flow US-05) | `AppHeader`, `Card` (per-tense row, reusing the visual contrast already established by `map-view.tsx`'s unlocked/locked `LevelNode`), `Badge` ("Locked" marker), lucide `Lock` icon | wireframe below |
| loading | N/A — SSR server component (modeled on `src/app/map/page.tsx`): unlock state per tense is computed server-side (same `gameLevels.tense` + `isLevelUnlocked`-style check the level map already uses) before the page renders; there is no client fetch to show a spinner for | — |
| empty | N/A — the tense list is the game's fixed 8-tense vocabulary (`openapi.yaml` `Tense` enum: presente, imperfetto, passato_remoto, futuro_semplice, passato_prossimo, condizionale_presente, congiuntivo_presente, congiuntivo_imperfetto); all 8 rows always render regardless of how many are unlocked — there is no zero-item list to show empty | — |
| error | N/A — no new error surface; an unauthenticated visit is handled identically to every other page via the existing `requireUser()` redirect (app-wide convention), not a per-screen state this feature introduces | — |

```text
+----------------------------------------------+
| AppHeader (existing — hearts, streak, nav)    |
+----------------------------------------------+
| Grammar coach                                 |
|                                                |
| +--------------------------------------------+|
| | Presente                     [ Review > ] ||  <- unlocked row (Card, clickable)
| +--------------------------------------------+|
| +--------------------------------------------+|
| | [Lock] Imperfetto      Badge: unlocks Lv 4 ||  <- locked row (Card, muted, not clickable)
| +--------------------------------------------+|
|   ... 6 more tense rows ...                   |
+----------------------------------------------+
```

### SCR-02 — Coach session (`/coach/[tense]`)

| State | Trigger / condition | Components (from the inventory) | Source-ref |
|---|---|---|---|
| default | Tense unlocked; SSR loads the rule explanation + first exercise prompt (`GET /api/coach/{tense}` 200, `practiceAvailable: true`) — AC-01 happy, AC-02/AC-03 entry | `Card` (rule block, reusing `grammar-intro.tsx`'s layout), `Card` + `Input` + `Button` (exercise prompt, reusing `question-card.tsx`'s layout) | wireframe below |
| empty (no exercises authored) | Tense unlocked but `practiceAvailable: false` — rule still shows, practice marked "not yet available" instead of hiding the tense or erroring (AC-01 edge case) | `Card` (rule block, unchanged), `Card` with a muted "Practice coming soon" notice in place of the exercise prompt | wireframe below |
| locked | Tense not unlocked — either on open (`GET` 403 `coach.tense_locked`) or re-checked at submit time after a mid-session re-lock (`POST .../answer` 403, same code) — AC-06, ux-flows Flow US-01/US-05 | `Card`, lucide `Lock` icon (same visual language as the SCR-01 locked row and the existing `map-view.tsx` locked `LevelNode`), `Button` ("Back to coach list") | wireframe below |
| submitting | Player has submitted an answer; `POST .../answer` is in flight (brief — QG-1 targets ≤100ms p95) | `Input`/`Button` disabled, matching `question-card.tsx`'s existing disabled-while-empty convention extended to disabled-while-pending | — (transient variant of default, no distinct layout) |
| success (correct) | `POST .../answer` 200 `correct: true` — AC-02 (single-word), AC-03 (full-sentence) | `Card` (verdict, reusing `feedback.tsx`'s correct-state styling: `verde` accent, check icon), `Button` ("Continue" → next prompt, or back to rule-only empty state if `nextExercise` is null) | wireframe below |
| wrong | `POST .../answer` 200 `correct: false`, `category` one of the four starter categories or `other` — AC-04 (category naming + precedence), AC-04b (full-sentence verb-target-only classification), AC-05 ("other" fallback, never a bare "incorrect") | `Card` (verdict, reusing `feedback.tsx`'s wrong-state styling: `rosso` accent, X icon, plus the named category label and `revealedAnswer`), `Button` ("Continue") | wireframe below |
| validation | Player attempts to submit an empty answer — prevented client-side (`Button` stays `disabled` until the `Input` is non-empty, the same guard `question-card.tsx` already applies), so the contract's `400 coach.invalid_request` is a defensive-only response the UI never surfaces as a visible error | — (prevented, no distinct layout) |
| error (not found) | Unknown `tense` path segment (`GET` 404 `coach.tense_not_found`) or a stale/tampered `exerciseId` at submit time (`POST .../answer` 404 `coach.exercise_not_found`) — not a `sad.md` §6 branch, added for REST completeness per the contract | `Card` (reusing `play-client.tsx`'s `isError` card: `rosso` message + outline `Button` back to the tense list) | wireframe below |

```text
+----------------------------------------------+   default / empty
| AppHeader                                      |
+----------------------------------------------+
| <- Back to coach                               |
| Card: rule explanation (title, intro, rules,   |
|       examples) — identical to the per-level   |
|       grammar intro (AC-07, same grammar.ts)   |
+----------------------------------------------+
| Card: exercise prompt + Input + [Check]        |  <- default only
|   -- or --                                     |
| Card: "Practice not available yet"             |  <- empty (no exercises)
+----------------------------------------------+
```

```text
+----------------------------------------------+   locked
| AppHeader                                      |
+----------------------------------------------+
| Card: [Lock] "This tense isn't unlocked yet.   |
|        Reach Level 7 to unlock it."            |
|        [ Back to coach list ]                  |
+----------------------------------------------+
```

```text
+----------------------------------------------+   success / wrong (same layout, verde vs rosso)
| AppHeader                                      |
+----------------------------------------------+
| Card: rule explanation (unchanged)             |
+----------------------------------------------+
| Card (verde, check icon): "Bravo!"             |  <- success
|   -- or --                                     |
| Card (rosso, X icon): "Wrong — wrong ending"   |  <- wrong, names the category
|   Correct form: ha parlato                     |  <- wrong, reveals the answer
|   [ Continue ]                                 |
+----------------------------------------------+
```

```text
+----------------------------------------------+   error (not found)
| AppHeader                                      |
+----------------------------------------------+
| Card: "Couldn't load this exercise."           |
|        [ Back to coach list ]                  |
+----------------------------------------------+
```

## New components

None — all screens compose the existing `src/components/ui.tsx` primitives (`Button`, `Input`,
`Card`, `Badge`) plus the visual patterns already established by `map-view.tsx` (locked/unlocked
rows) and `feedback.tsx` (correct/wrong verdict card). No new primitive is introduced by this
feature.
