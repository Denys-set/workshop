---
id: T7
title: "POST /api/coach/[tense]/answer route handler"
layer: "ports"
deps: ["T5"]
blocks: ["T8", "T10"]
acs: ["AC-02", "AC-03", "AC-04", "AC-05", "AC-06"]
files_hint: ["src/app/api/coach/[tense]/answer/route.ts"]
owner: "Denys Kubrakov"
estimate: "S"
context_budget: "M"
status: "done"
step: "COMMIT"
---

# T7 — POST /api/coach/[tense]/answer route handler

## Place in the sequence

- **Blocked by:** T5 — needs `gradeCoachAnswer`. **Blocks:** T8 — no-leak contract test, T10 — the
  `coach-client.tsx` exercise widget (calls this route via TanStack Query). **Wave:** 4 (parallel
  with T6).
- **Lane:** own lane — distinct file from T6's `route.ts`.

## Why (user story)

> **As a** Player
> **I want** to answer a single-word conjugation exercise in the coach
> **So that** I can test my understanding of the rule
>
> — `spec.md §4, US-02, verbatim` · full text: [spec.md](../spec.md)

This task wires `gradeCoachAnswer` (T5) into a Next.js route handler, including the Zod
`safeParse` request-body validation the repo's convention requires.

## Inlined context

> Zod `safeParse` + `{ error: string }` in server actions; API routes return
> `NextResponse.json({ error }, { status })`
>
> — `sad.md §2, Constraints — Error handling, abridged` · full text: [sad.md](../sad.md)

> a separate submit route performs the accepted/wrong-variant lookup and mistake-category
> classification server-side, returning only the verdict + category label.
>
> — `sad.md §4, strategic choice 2, abridged` · full text: [sad.md](../sad.md)

**Fallback:** insufficient or contradicted by the code → read `contracts/openapi.yaml`'s
`submitCoachAnswer` operation in full and follow it. Do not guess.

## Data delta

No DB changes — delegates entirely to T5.

## API contract

- `POST /api/coach/{tense}/answer` → request `CoachAnswerSubmit` (`{ exerciseId, answer }`) →
  `200 CoachAnswerResult` · `400 coach.invalid_request` (malformed body) · `401` · `403
  coach.tense_locked` · `404 coach.exercise_not_found`.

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

> **Given** a Player submits a wrong answer in the coach
> **When** the system checks it
> **Then** the system marks it wrong and names which starter mistake category applies [...] reveals
> the correct answer and advances to the next exercise
>
> — `spec.md §5, AC-04, abridged` · full text: [spec.md](../spec.md)

### AC-05 — domain invariant

> **Given** a Player's wrong answer does not cleanly map to any starter mistake category
> **When** the system explains the mistake
> **Then** the system labels it with a general "other" category rather than a bare "incorrect"
>
> — `spec.md §5, AC-05, verbatim` · full text: [spec.md](../spec.md)

### AC-06 — authorization

> the unlock check is enforced server-side on every request that fetches coach content or grades an
> exercise for that tense, not only on opening the screen
>
> — `spec.md §5, AC-06, abridged` · full text: [spec.md](../spec.md)

## Checklist

- [ ] `src/app/api/coach/[tense]/answer/route.ts`: `export async function POST(req, { params })`.
- [ ] Get the current user; `401` if absent.
- [ ] `safeParse` the body against a Zod schema matching `CoachAnswerSubmit`
      (`exerciseId: number`, `answer: string().min(1)`); `400 coach.invalid_request` on failure.
- [ ] Call `gradeCoachAnswer(params.tense, body.exerciseId, body.answer, user)` (T5); map its
      discriminated result: `{ kind: "locked" }` → `403 coach.tense_locked`; `{ kind: "not_found" }`
      → `404 coach.exercise_not_found`; otherwise → `200` with the `CoachAnswerResult` shape.

## Edge cases

| Case | Behaviour |
|---|---|
| Empty/missing `answer` in body | `400 coach.invalid_request` |
| `exerciseId` not found or belongs to another tense | `404 coach.exercise_not_found` |
| Tense re-locked between screen open and submit | `403 coach.tense_locked` |

## Definition of Done

- [ ] handler returns the spec'd outcome for AC-02/AC-03 (correct) and AC-04/AC-05 (wrong +
      category) (route-level test or integration test with a mocked `gradeCoachAnswer`).
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
