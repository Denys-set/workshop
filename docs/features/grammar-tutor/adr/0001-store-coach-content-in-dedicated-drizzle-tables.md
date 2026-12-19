---
status: Accepted
owner: "Denys Kubrakov"
reviewers: ["Tech Lead"]
updated_at: "2026-12-19"
feature_size: "M"
ticket: "grammar-tutor"
---

# 0001 — Store coach content in dedicated Drizzle tables

- **Status:** Accepted
- **Date:** 2026-12-19
- **Deciders:** Denys Kubrakov (Architect) + user, during `design`'s Socratic walk

## Context

Grammar coach needs new authored content that the game's existing `grammar.ts` module has no shape
for: per-tense exercises (single-word and full-sentence prompts), per-exercise accepted-answer
variants, and author-tagged wrong-answer variants carrying a mistake category. Grading must stay
server-authoritative (spec AC-02) — the accepted/wrong-variant lists can never reach the client — and
a Player's coach session reads this content on every request (open coach, submit an exercise). This
decision fixes where that content is authored and queried from, before §5's building-block view and
§8's data-access conventions can be written.

## Decision drivers

- Answer-key confidentiality (spec §6.1): accepted-variant and wrong-variant/category data must be
  queryable server-side only, never serialized into a client payload.
- Latency NFR (spec §6): ≤200ms p95 opening the coach, ≤100ms p95 grading — content lookups must be
  cheap, indexed reads, not a full-module import parsed per request.
- No self-service authoring UI in v1 (spec §3 Non-goals) — content is seeded once before launch via
  "direct database edit or configuration file," so the storage shape must support a one-time seed,
  not a runtime editing surface.
- Repo convention (`docs/architecture-map.md` §Conventions): no repository/service layer, direct
  Drizzle calls from `src/lib/*`; migrations via drizzle-kit into `drizzle/`.

## Considered options

1. **New DB tables, Drizzle-authored** — `coachExercises`, `coachAcceptedVariants`,
   `coachWrongVariants` (carrying the mistake-category label), seeded via a drizzle-kit migration +
   seed script, queried the same way every other game table already is.
2. **Extend `grammar.ts` with exercise data (code-as-content)** — keep exercises/variants/categories
   as typed TS literals alongside the existing rule content, no new table or migration.

## Decision outcome

**Chosen:** Option 1 (new DB tables). Querying indexed rows server-side is the cheaper, more
direct fit for the latency NFR and for keeping accepted/wrong-variant data out of any payload that
could reach the client — a TS-literal module would need to be filtered down to "safe" fields before
ever touching a response, which is an easy place to accidentally leak the answer key. Dedicated
tables also match the repo's existing seed-via-migration authoring model for every other
content-bearing table (`verbs`, `conjugations`, `gameLevels`).

## Consequences

**Positive**
- Answer-key confidentiality is structural, not a per-request filtering step: the client-facing
  query never selects the accepted/wrong-variant columns.
- Follows the exact same migration + seed pipeline every other content table already uses — no new
  authoring tooling.
- Indexed lookups by `(tense, verbId)` or `(exerciseId)` keep grading/content-fetch latency in line
  with the existing level/session queries.

**Negative**
- More schema surface than a TS-literal file: three new tables, migrations, and a seed script to
  write and keep in sync, versus editing one module.
- A future content tweak (e.g. adding an accepted variant) needs a migration or a direct DB write
  rather than a code change + redeploy.

**Neutral**
- Switching to code-as-content later is possible but needs a data migration (export rows → TS
  literals) and a rewrite of the content-fetch/grading query paths.

## Links

- Spec: [[../spec.md]]
- SAD: [[../sad.md]] §4
- Related ADR: none yet
