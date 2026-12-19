---
id: T8
title: "Response-shape contract test: coach routes never serialize accepted/wrong-variant data"
layer: "tests"
deps: ["T6", "T7"]
blocks: []
acs: ["AC-02"]
files_hint: ["src/app/api/coach/[tense]/route.test.ts", "src/app/api/coach/[tense]/answer/route.test.ts"]
owner: "Denys Kubrakov"
estimate: "S"
context_budget: "S"
status: "done"
step: "COMMIT"
---

# T8 — Response-shape contract test: coach routes never serialize accepted/wrong-variant data

## Place in the sequence

- **Blocked by:** T6 — GET route, T7 — POST route (both must exist to test against). **Blocks:**
  none — leaf task. **Wave:** 5.
- **Lane:** own lane — new test files alongside, not inside, T6/T7's route files.

## Why (user story)

> (Cross-cutting — this is QG-2's explicit "How verify" line, not a single user story.)

This task is the structural proof that ADR-0002's confidentiality goal holds for real: a seeded DB
with known accepted/wrong-variant strings, then an assertion that neither ever appears anywhere in
either route's JSON response, under any branch (correct, wrong-starter-category, wrong-other).

## Inlined context

> **Then:** ... accepted-answer lists and mistake-category rules never appear in any client response
> (ADR-0001, ADR-0002).
> **How verify:** ... a response-shape test asserting the content-fetch endpoint never serializes
> accepted/wrong-variant fields.
>
> — `sad.md §10, QG-2, abridged` · full text: [sad.md](../sad.md)

> **Hard rule:** grading (single-word and full-sentence alike) stays server-authoritative [...] so
> the accepted-answer lists never ship to the client.
>
> — `spec.md §5, AC-02, abridged` · full text: [spec.md](../spec.md)

**Fallback:** insufficient or contradicted by the code → read [sad.md](../sad.md) §10 QG-2 in full
and [adr/0002-split-coach-content-and-grading-into-separate-endpoints.md](../adr/0002-split-coach-content-and-grading-into-separate-endpoints.md), and follow those. Do not guess.

## Data delta

No DB changes — this task seeds a test-only exercise with distinctive accepted/wrong-variant
strings (e.g. `"UNIQUE_ACCEPTED_MARKER"`, `"UNIQUE_WRONG_MARKER"`) to assert they never leak.

## API contract

Covers both `GET /api/coach/{tense}` (T6) and `POST /api/coach/{tense}/answer` (T7) — no new
endpoint of its own.

## Acceptance criteria

### AC-02 — happy path (confidentiality clause)

> ... grading (single-word and full-sentence alike) stays server-authoritative, the same model the
> rest of the game already uses, so the accepted-answer lists never ship to the client.
>
> — `spec.md §5, AC-02, abridged` · full text: [spec.md](../spec.md)

## Checklist

- [ ] Seed a test `coach_exercises` row with a distinctive `coach_accepted_variants.variant` and two
      `coach_wrong_variants.variant`/`.category` rows.
- [ ] `GET /api/coach/{tense}` response (`route.test.ts`): `JSON.stringify(response)` does not
      contain the marker strings, and does not contain any `accepted`/`wrong`/`variants` key.
- [ ] `POST .../answer` response, correct-answer case: same marker-string assertion.
- [ ] `POST .../answer` response, wrong-answer case (both a starter-category match and the `"other"`
      fallback): same marker-string assertion — only `category` (the label) and `revealedAnswer` (a
      single accepted string, by contract) may appear, never the full lists.

## Edge cases

| Case | Behaviour |
|---|---|
| Wrong-answer response legitimately includes `revealedAnswer` | assert it equals exactly one accepted variant string, not an array, and the *other* accepted variants (if more than one exists) are absent |

## Definition of Done

- [ ] All four assertions above pass against the real T6/T7 route handlers (not mocked).
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
