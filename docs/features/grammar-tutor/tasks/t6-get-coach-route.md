---
id: T6
title: "GET /api/coach/[tense] route handler"
layer: "ports"
deps: ["T4"]
blocks: ["T8"]
acs: ["AC-01", "AC-06"]
files_hint: ["src/app/api/coach/[tense]/route.ts"]
owner: "Denys Kubrakov"
estimate: "S"
context_budget: "S"
status: "done"
step: "COMMIT"
---

# T6 — GET /api/coach/[tense] route handler

## Place in the sequence

- **Blocked by:** T4 — needs `getCoachContent`. **Blocks:** T8 — no-leak contract test (asserts over
  this route's responses too). **Wave:** 4 (parallel with T7).
- **Lane:** own lane — distinct file from T7's `.../answer/route.ts`.

## Why (user story)

> **As a** Player
> **I want** to review a grammar rule/tense I've already unlocked
> **So that** I can revisit it without replaying a level
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

This task wires `getCoachContent` (T4) into a Next.js route handler following the repo's existing
error/response convention.

## Inlined context

> API routes return `NextResponse.json({ error }, { status })`
>
> — `sad.md §2, Constraints — Error handling, abridged` · full text: [sad.md](../sad.md)

> content route returns only the rule explanation + exercise prompt
>
> — `sad.md §4, strategic choice 2, abridged` · full text: [sad.md](../sad.md)

**Repo convention (source code):** `src/app/api/progress/route.ts` shows the shape — check
`getCurrentUser()`/`requireUser()`-equivalent auth first (401 if absent), parse path params, call
the lib function, map its discriminated result to the right HTTP status, return
`NextResponse.json(...)`.

**Fallback:** insufficient or contradicted by the code → read `contracts/openapi.yaml`'s
`getCoachContent` operation in full and an existing route handler (`src/app/api/progress/route.ts`),
and follow those. Do not guess.

## Data delta

No DB changes — delegates entirely to T4.

## API contract

- `GET /api/coach/{tense}` → `200 CoachContent` · `401` (no session) · `403 coach.tense_locked`
  (`{ unlocksAtLevelId }`) · `404 coach.tense_not_found`.
- Path param: `tense` (`Tense` enum, see `contracts/openapi.yaml` `components.schemas.Tense`).

— `contracts/openapi.yaml, operationId getCoachContent, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-01 — happy path

> **Given** a Player has unlocked a tense in the level map
> **When** they open the grammar coach for that tense
> **Then** the system shows the rule explanation sourced from the same content as the per-level
> intro — if the tense is unlocked but has no authored exercises yet, the coach still shows the rule
> explanation, with practice marked as not yet available, rather than hiding the tense or erroring
>
> — `spec.md §5, AC-01, verbatim` · full text: [spec.md](../spec.md)

### AC-06 — authorization

> **Given** a Player has not unlocked a tense in the level map
> **When** they attempt to open the grammar coach for that tense
> **Then** the system blocks access and tells the Player which level unlocks it
>
> — `spec.md §5, AC-06, abridged` · full text: [spec.md](../spec.md)

## Checklist

- [ ] `src/app/api/coach/[tense]/route.ts`: `export async function GET(req, { params })`.
- [ ] Get the current user; `401 { code: "coach.unauthorized", message: "Log in to use the grammar
      coach." }` if absent.
- [ ] Call `getCoachContent(params.tense, user)` (T4); map its discriminated result:
      `{ kind: "locked" }` → `403 coach.tense_locked` with `details.unlocksAtLevelId`;
      `{ kind: "not_found" }` → `404 coach.tense_not_found`; otherwise → `200` with the
      `CoachContent` shape.
- [ ] Error envelope matches `components.schemas.Error` (`code`, `message`, optional `details`).

## Edge cases

| Case | Behaviour |
|---|---|
| No session cookie | `401 coach.unauthorized` |
| Unknown `tense` path segment | `404 coach.tense_not_found` |
| Tense not unlocked | `403 coach.tense_locked` with `unlocksAtLevelId` |

## Definition of Done

- [ ] handler returns the spec'd outcome for AC-01 and AC-06 (route-level test or integration test
      hitting the handler directly with a mocked `getCoachContent`).
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
