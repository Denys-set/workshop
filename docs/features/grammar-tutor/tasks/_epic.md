# Epic — grammar-tutor

> **Spec:** [spec.md](../spec.md) · **Design:** [sad.md](../sad.md) · **Data model:**
> [data-model.md](../data-model.md) · **API:** [openapi.yaml](../contracts/openapi.yaml) ·
> **Screens:** [screens.md](../screens.md) · **ADRs:** [adr/](../adr/)

## Goal

Ship the grammar coach: a new on-demand flow where a Player reviews an already-unlocked Italian
grammar rule/tense (reusing `grammar.ts` as the single source of truth), practices single-word and
full-sentence exercises, and gets a specific, named mistake-category explanation when wrong — all
server-authoritative, with the existing per-tense unlock check enforced on every request (spec §2
Goals).

## Scope

- **In:** three new Drizzle tables (`coach_exercises`, `coach_accepted_variants`,
  `coach_wrong_variants`, ADR-0001), two API routes (content fetch + answer submit, ADR-0002), two
  new screens (`/coach` tense list, `/coach/[tense]` session), a new nav entry, and a minimal v1
  content seed across all 8 tenses.
- **Out (spec §3 Non-goals):** dynamic/LLM-generated content, free-form chat, voice/pronunciation
  grading, an exhaustive mistake taxonomy beyond the 4 starter categories + "other", fuzzy/edit-
  distance grading, and any self-service content-authoring UI.

## Task map

```mermaid
flowchart LR
    T1[T1 migration: schema+migrations] --> T3[T3 infra: coach-repo.ts]
    T1 --> T13[T13 migration: content seed]
    T3 --> T4[T4 app: getCoachContent]
    T2[T2 domain: coach-classify.ts] --> T5[T5 app: gradeCoachAnswer]
    T3 --> T5
    T4 --> T6[T6 ports: GET route]
    T5 --> T7[T7 ports: POST route]
    T6 --> T8[T8 tests: no-leak contract]
    T7 --> T8
    T7 --> T10[T10 ui: coach-client.tsx]
    T4 --> T11[T11 ui: SCR-02 page shell]
    T10 --> T11
    T9[T9 ui: SCR-01 tense list] --> T12[T12 wiring: nav entry]
    T11 --> T12
```

## Tasks

See [tracker.md](./tracker.md) for status. Machine contract: [tasks.json](../tasks.json).

| # | Task | Layer | Blocked by | DoD (short) |
|---|---|---|---|---|
| T1 | Schema + promote staged migrations | migration | — | migration applies/reverts cleanly |
| T2 | Mistake-category classification (precedence + verb-target rule) | domain | — | unit tests cover precedence + AC-04b + AC-05 |
| T3 | `coach-repo.ts` Drizzle queries | infra | T1 | unit tests cover every query's happy + empty path |
| T4 | `getCoachContent` app composition | app | T3 | AC-01/AC-06/AC-07 covered by unit tests |
| T5 | `gradeCoachAnswer` app composition | app | T2, T3 | AC-02/03/04/04b/05/06 covered + no-leak assertion |
| T6 | `GET /api/coach/[tense]` route | ports | T4 | handler returns spec'd status for AC-01/AC-06 |
| T7 | `POST /api/coach/[tense]/answer` route | ports | T5 | handler returns spec'd status for AC-02..06 |
| T8 | No-leak response-shape contract test | tests | T6, T7 | marker strings never appear in either response |
| T9 | SCR-01 coach tense list screen | ui | — | all 8 tenses always render, locked never hidden |
| T10 | Coach exercise client widget | ui | T7 | correct/wrong/other renders + advance tested |
| T11 | SCR-02 session page shell | ui | T4, T10 | default/empty/locked states render distinctly |
| T12 | AppHeader "Coach" nav entry | wiring | T9, T11 | link renders and navigates to `/coach` |
| T13 | Seed minimal v1 content (8 tenses) | migration | T1 | seed idempotent + manual QA 0 false negatives |

## Risks / Hard rules

- **AC-02 / ADR-0002 (QG-2):** accepted-answer lists and mistake-category rules must never appear in
  any client-visible response — T5/T7 and the T8 contract test are the enforcement points.
- **AC-07:** the coach and the per-level intro must always render from the exact same `grammar.ts`
  keyed entries — T4 must call the existing `getGrammar()`, never a copy.
- **sad.md §11 accepted debt:** T13 deliberately seeds *minimal* v1 content per tense, not an
  exhaustive bank — deeper authoring is tracked as post-launch follow-up, not blocking this epic.
- **No new unlock concept (spec §1):** T4/T5/T9 must all derive "tense unlocked" from the exact same
  existing `isLevelUnlocked` walk `src/app/map/page.tsx` already uses — not a new flag.
