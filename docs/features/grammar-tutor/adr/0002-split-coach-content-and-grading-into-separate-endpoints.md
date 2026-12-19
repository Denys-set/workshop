---
status: Accepted
owner: "Denys Kubrakov"
reviewers: ["Tech Lead", "Security Lead"]
updated_at: "2026-12-19"
feature_size: "M"
ticket: "grammar-tutor"
---

# 0002 — Split coach content and grading into separate endpoints

- **Status:** Accepted
- **Date:** 2026-12-19
- **Deciders:** Denys Kubrakov (Architect) + user, during `design`'s Socratic walk

## Context

The coach screen needs to (1) show a rule explanation + the current exercise prompt, and (2) grade a
submitted answer and reveal a mistake category when wrong. Spec AC-02/AC-06 require grading to be
server-authoritative and the accepted-answer/mistake-category data to never reach the client,
enforced on every request that fetches coach content or grades an exercise, not only on opening the
screen. ADR-0001 already puts that data behind dedicated DB tables; this decision fixes the API
shape that keeps it from leaking through a response payload.

## Decision drivers

- Answer-key confidentiality (spec §6.1, AC-02, AC-06) — accepted-variant and wrong-variant/category
  rows must never serialize into a client-visible response.
- Server-side unlock enforcement on every content-fetch and every grading call (AC-06), not just
  screen-open.
- Latency NFR (spec §6): ≤200ms p95 opening the coach, ≤100ms p95 grading.

## Considered options

1. **Two endpoints — content fetch vs. answer submission** — a GET-style route returns only the rule
   explanation + exercise prompt; a separate submit route receives the Player's answer, performs the
   accepted/wrong-variant lookup and category classification server-side, and returns only the
   verdict + category label (never the accepted-variant list itself).
2. **One endpoint, client-side filtering** — a single route returns the full exercise payload
   (prompt + accepted variants + wrong-variant categories) and the client UI hides/ignores the
   answer-bearing fields until grading; correctness is enforced by convention in the UI layer, not by
   what the server actually sends.

## Decision outcome

**Chosen:** Option 1 (two endpoints). Confidentiality has to be structural — a single payload that
*could* contain the answer key is one DevTools inspection away from leaking it, which directly
violates AC-02's "accepted-answer lists never ship to the client." Splitting fetch from grading also
matches the existing codebase's precedent (level session vs. level complete are already separate
routes) and keeps each endpoint's response shape small, which helps the latency NFR.

## Consequences

**Positive**
- Confidentiality holds even if the UI has a bug — the server never emits the answer key in the
  first place.
- Matches the existing route-per-concern precedent (`/api/levels/[id]/session` vs.
  `/api/levels/[id]/complete`).
- Each response stays small (prompt-only vs. verdict-only), keeping payload size — and therefore
  latency — low.

**Negative**
- Two round-trips per exercise interaction (fetch, then submit) instead of one; a client must hold
  local-only UI state (the typed answer) between them.
- Slightly more routing/wiring code than a single endpoint.

**Neutral**
- Collapsing back into one endpoint later is possible but would need re-auditing every response path
  for leaked answer-key fields — not a trivial revert.

## Links

- Spec: [[../spec.md]]
- SAD: [[../sad.md]] §4
- Related ADR: [[0001-store-coach-content-in-dedicated-drizzle-tables]]
