---
id: T11
title: "SCR-02 Coach session page shell (/coach/[tense]) — rule explanation + locked/empty states"
layer: "ui"
deps: ["T4", "T10"]
blocks: ["T12"]
acs: ["AC-01", "AC-06", "AC-07"]
files_hint: ["src/app/(main)/coach/[tense]/page.tsx"]
owner: "Denys Kubrakov"
estimate: "M"
context_budget: "M"
status: "done"
step: "COMMIT"
---

# T11 — SCR-02 Coach session page shell (`/coach/[tense]`) — rule explanation + locked/empty states

## Place in the sequence

- **Blocked by:** T4 — needs `getCoachContent` for SSR, T10 — mounts the exercise widget. **Blocks:**
  T12 — AppHeader nav entry (this is the destination the nav link + SCR-01 point at). **Wave:** 6.
- **Lane:** own lane — new page file.

## Why (user story)

> **As a** Player
> **I want** to review a grammar rule/tense I've already unlocked
> **So that** I can revisit it without replaying a level
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

This task composes T4's content fetch into the SSR page shell, rendering the rule explanation plus
the locked and no-exercises-yet states, and mounting T10's exercise widget for the default state.

## Inlined context

> SCR-02 — Coach session (`/coach/[tense]`) · default: Tense unlocked; SSR loads the rule
> explanation + first exercise prompt (`GET /api/coach/{tense}` 200, `practiceAvailable: true`) ·
> Components: `Card` (rule block, reusing `grammar-intro.tsx`'s layout), `Card` + `Input` + `Button`
> (exercise prompt, reusing `question-card.tsx`'s layout) · empty (no exercises authored): Tense
> unlocked but `practiceAvailable: false` — rule still shows, practice marked "not yet available"
> instead of hiding the tense or erroring · locked: Tense not unlocked — either on open (`GET` 403
> `coach.tense_locked`) or re-checked at submit time after a mid-session re-lock (`POST .../answer`
> 403, same code) · Components: `Card`, lucide `Lock` icon, `Button` ("Back to coach list").
>
> — `screens.md §SCR-02, abridged` · full text: [screens.md](../screens.md)

> **Hard rule:** both the coach and the per-level intro render the rule explanation from the exact
> same keyed entries in `grammar.ts` (no duplication, no separate content copies that could diverge).
>
> — `spec.md §5, AC-07, abridged` · full text: [spec.md](../spec.md)

**Repo convention (source code):** this page calls `getCoachContent` (T4) directly server-side
(no client fetch for the initial load — matches SCR-01's "loading: N/A" note) and renders a
`grammar-intro.tsx`-style `Card` for the rule, passing the fetched `nextExercise` down as the
initial prop to `coach-client.tsx` (T10) when `practiceAvailable: true`.

**Fallback:** insufficient or contradicted by the code → read [screens.md](../screens.md) §SCR-02 in
full and follow it. Do not guess.

## Data delta

No DB changes — delegates entirely to T4's `getCoachContent`.

## API contract

- Calls `getCoachContent` (T4) server-side directly — not a client-side `fetch` of the `GET`
  route (T6 is for direct/external API consumers and the client widget's error-recovery path, per
  the repo's existing SSR-vs-client-fetch split in `src/app/map/page.tsx`).

Internal — no new API surface of its own.

## Acceptance criteria

### AC-01 — happy path

> **Given** a Player has unlocked a tense in the level map
> **When** they open the grammar coach for that tense
> **Then** the system shows the rule explanation sourced from the same content as the per-level intro
> — if the tense is unlocked but has no authored exercises yet, the coach still shows the rule
> explanation, with practice marked as not yet available, rather than hiding the tense or erroring
>
> — `spec.md §5, AC-01, verbatim` · full text: [spec.md](../spec.md)

### AC-06 — authorization (session-screen half)

> **Given** a Player has not unlocked a tense in the level map
> **When** they attempt to open the grammar coach for that tense
> **Then** the system blocks access and tells the Player which level unlocks it
>
> — `spec.md §5, AC-06, abridged` · full text: [spec.md](../spec.md)

### AC-07 — cross-context

> both the coach and the per-level intro render the rule explanation from the exact same keyed
> entries in grammar.ts (no duplication, no separate content copies that could diverge)
>
> — `spec.md §5, AC-07, abridged` · full text: [spec.md](../spec.md)

## Checklist

- [ ] `src/app/(main)/coach/[tense]/page.tsx`: server component, `requireUser()`, call
      `getCoachContent(params.tense, user)` (T4).
- [ ] `{ kind: "locked" }` → render the locked-state `Card` (Lock icon, "This tense isn't unlocked
      yet. Reach Level N to unlock it.", "Back to coach list" button) — no rule or exercise content.
- [ ] `{ kind: "not_found" }` → 404 (Next.js `notFound()`).
- [ ] Otherwise: render the rule-explanation `Card` (AC-01/AC-07) always; if `practiceAvailable`,
      mount `coach-client.tsx` (T10) with the `nextExercise` prop; else render the "Practice not
      available yet" muted `Card` instead.

## Edge cases

| Case | Behaviour |
|---|---|
| Tense unlocked, no exercises authored | rule shown, "Practice not available yet" card, no widget mounted |
| Tense locked | locked-state card only, never the rule |
| Unknown tense | 404 |

## Definition of Done

- [ ] A test (or manual check) confirms each of the three states (default, empty, locked) renders
      distinctly per screens.md §SCR-02.
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
