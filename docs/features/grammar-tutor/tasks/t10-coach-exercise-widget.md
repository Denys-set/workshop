---
id: T10
title: "Coach exercise client widget (coach-client.tsx) — prompt, submit, verdict, advance"
layer: "ui"
deps: ["T7"]
blocks: ["T11"]
acs: ["AC-02", "AC-03", "AC-04", "AC-04b", "AC-05"]
files_hint: ["src/components/game/coach-client.tsx"]
owner: "Denys Kubrakov"
estimate: "M"
context_budget: "M"
status: "done"
step: "COMMIT"
---

# T10 — Coach exercise client widget (`coach-client.tsx`) — prompt, submit, verdict, advance

## Place in the sequence

- **Blocked by:** T7 — POST route must exist to submit against. **Blocks:** T11 — SCR-02 page shell
  (mounts this widget). **Wave:** 5 (parallel with T8, T9 already done).
- **Lane:** own lane — new component file.

## Why (user story)

> **As a** Player
> **I want** to answer a single-word conjugation exercise in the coach
> **So that** I can test my understanding of the rule
>
> — `spec.md §4, US-02, verbatim` · full text: [spec.md](../spec.md)

This task is the client-side exercise loop: render the current prompt, submit the typed answer,
show the verdict (correct / wrong + category + revealed answer), then advance.

## Inlined context

> **UI-architecture (web-frontend):** Hybrid — an SSR server component renders the rule explanation
> [...], composed with a client component for the exercise loop (Zustand client run-state + TanStack
> Query server sync, modelled on `src/components/game/play-client.tsx`).
>
> — `sad.md §4, abridged` · full text: [sad.md](../sad.md)

> SCR-02 ... submitting: Player has submitted an answer; `POST .../answer` is in flight (brief — QG-1
> targets ≤100ms p95) · Components: `Input`/`Button` disabled, matching `question-card.tsx`'s
> existing disabled-while-empty convention extended to disabled-while-pending · success (correct):
> `Card` (verdict, reusing `feedback.tsx`'s correct-state styling: verde accent, check icon),
> `Button` ("Continue" → next prompt, or back to rule-only empty state if `nextExercise` is null) ·
> wrong: `Card` (verdict, reusing `feedback.tsx`'s wrong-state styling: rosso accent, X icon, plus
> the named category label and `revealedAnswer`), `Button` ("Continue") · validation: Player attempts
> to submit an empty answer — prevented client-side (`Button` stays disabled until the `Input` is
> non-empty, the same guard `question-card.tsx` already applies).
>
> — `screens.md §SCR-02, abridged` · full text: [screens.md](../screens.md)

**Repo convention (source code):** model on `src/components/game/play-client.tsx` (Zustand store +
TanStack Query mutation) and `src/components/game/feedback.tsx` (verdict card styling,
`usePlayStore`-style read) — this widget owns its own small store/query, not the existing
`play-client.tsx` one (different exercise type, different endpoint).

**Fallback:** insufficient or contradicted by the code → read [screens.md](../screens.md) §SCR-02 in
full and `src/components/game/play-client.tsx` + `src/components/game/feedback.tsx`, and follow
those. Do not guess.

## Data delta

No DB changes — client-only, talks to the POST route (T7) via TanStack Query.

## API contract

- Calls `POST /api/coach/{tense}/answer` with `{ exerciseId, answer }`, consumes `CoachAnswerResult`
  (`correct`, `category`, `revealedAnswer`, `nextExercise`).

— `contracts/openapi.yaml, operationId submitCoachAnswer, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-02 — happy path

> **Given** a Player is in the grammar coach for a tense
> **When** they submit a correct single-word conjugation answer
> **Then** the system confirms it is correct and advances to the next exercise
>
> — `spec.md §5, AC-02, abridged` · full text: [spec.md](../spec.md)

### AC-03 — happy path

> **Given** a Player is doing a full-sentence exercise in the coach
> **When** they submit an answer matching one of the authored accepted variants for that sentence
> **Then** the system confirms it is correct
>
> — `spec.md §5, AC-03, verbatim` · full text: [spec.md](../spec.md)

### AC-04 — error

> **Then** the system marks it wrong and names which starter mistake category applies, in plain
> language [...] After marking an answer wrong and naming its category, the system reveals the
> correct answer and advances to the next exercise — the Player does not retry the same exercise.
>
> — `spec.md §5, AC-04, abridged` · full text: [spec.md](../spec.md)

### AC-04b — edge case

> (Server-classified; this widget only renders whichever `category` the response carries — no
> client-side classification logic.)
>
> — `spec.md §5, AC-04b, abridged` · full text: [spec.md](../spec.md)

### AC-05 — domain invariant

> **Then** the system labels it with a general "other" category rather than a bare "incorrect" —
> every wrong answer in the coach always gets a category label
>
> — `spec.md §5, AC-05, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] `src/components/game/coach-client.tsx`: props take the initial `CoachExercisePrompt` (from
      SSR) + `tense`.
- [ ] Local state: current prompt, typed answer, verdict (`null` while none yet).
- [ ] `Input` + `Button("Check")`, disabled while the input is empty (client-side validation
      mirroring the `400` the server would otherwise return).
- [ ] On submit: TanStack Query mutation → `POST .../answer`; disable `Input`/`Button` while
      pending (submitting state).
- [ ] On response: render `feedback.tsx`-style verdict card — verde/check if `correct`, rosso/X +
      category label (map the enum value to plain-language text, e.g. `wrong_auxiliary_agreement` →
      "wrong auxiliary agreement") + `revealedAnswer` if not.
- [ ] `Button("Continue")` → if `nextExercise` is non-null, load it as the new current prompt and
      clear the verdict/input; if `null`, signal the parent (SCR-02 shell, T11) to show the
      rule-only "practice not available" state.

## Edge cases

| Case | Behaviour |
|---|---|
| Empty input | `Button` stays disabled, no request sent |
| `nextExercise: null` after a verdict | "Continue" returns to the rule-only state, not a dead end |
| `403 coach.tense_locked` mid-session | show the same locked-state card the SSR shell (T11) shows on direct open |
| `404 coach.exercise_not_found` | show the error card (SCR-02 "error (not found)" state) with a link back to `/coach` |

## Definition of Done

- [ ] Component tests (Vitest + Testing Library, matching repo convention) for: correct-answer
      render, wrong-with-category render, wrong-with-"other" render, disabled-while-empty, "Continue"
      advancing to the next prompt.
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
