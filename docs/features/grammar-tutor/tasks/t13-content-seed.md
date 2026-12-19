---
id: T13
title: "Seed minimal v1 coach content across all 8 tenses (coach-content-dataset.ts + seed.ts)"
layer: "migration"
deps: ["T1"]
blocks: []
acs: ["AC-01"]
files_hint: ["src/lib/game/coach-content-dataset.ts", "src/db/seed.ts"]
owner: "Denys Kubrakov"
estimate: "M"
context_budget: "M"
status: "done"
step: "COMMIT — manual QA pass (spec §6 NFR) still pending before ship"
---

# T13 — Seed minimal v1 coach content across all 8 tenses (`coach-content-dataset.ts` + `seed.ts`)

## Place in the sequence

- **Blocked by:** T1 — schema + migrations must exist first. **Blocks:** none directly — but
  without this task, every other task's happy-path behaviour is unobservable in a running app (no
  rows to grade against). **Wave:** 2 (parallel with T3).
- **Lane:** own lane — new dataset file + an addition to the existing `src/db/seed.ts`.

## Why (user story)

> **As a** Player
> **I want** to review a grammar rule/tense I've already unlocked
> **So that** I can revisit it without replaying a level
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

Spec §8's two open questions (exact v1 category list, launch tense coverage) are now resolved
(2026-12-19): the four starter categories are final, and all 8 tenses in the game's fixed `Tense`
enum are in scope for v1. This task is the actual authored content that makes AC-01..AC-05
observable end to end, not just passable in unit tests with inline fixtures.

## Inlined context

> No self-service content-authoring UI in v1 — authored content (exercises, accepted variants,
> mistake categories) is seeded manually via direct database edit or a migration/config file (spec
> §3 Non-goals); acceptable while content volume is small, may need an authoring UI in v2.
>
> — `sad.md §11, Accepted debt, verbatim` · full text: [sad.md](../sad.md)

> Real authored content (actual exercises, accepted variants, wrong variants + categories) is not
> seeded by this pass — spec §8 leaves the exact v1 mistake-category labels and tense/topic coverage
> as open questions owned by Denys Kubrakov, due before `sdd:tasks`. [...] When resolved, content
> seeding follows the "lookup data" bucket [...] not sketched here to avoid inventing placeholder
> grammar content.
>
> — `data-model.md §Open items, abridged` · full text: [data-model.md](../data-model.md)

**Resolution (this task acts on it):** spec.md §8 now reads "Resolved (2026-12-19): the four named
categories are final for v1" and "all 8 tenses in the game's fixed `Tense` enum ... are in scope for
v1 content authoring."

**Scope guard — keep this task ≤1 day:** "all 8 tenses in scope" means every tense is eligible
(AC-01/AC-06), not that every tense needs an exhaustive exercise bank at launch. This task seeds
enough per tense to exercise every AC in a running app: at minimum 1 `single_word` + 1
`full_sentence` exercise per tense, each with ≥1 accepted variant and ≥2 wrong variants covering at
least 2 distinct starter categories across the full set (so AC-04's precedence is reachable in a
real session, not just unit fixtures). Deeper content (more exercises per tense, full category
coverage per tense) is accepted debt per `sad.md §11`, authored incrementally post-launch.

**Fallback:** insufficient or contradicted by the code → read [spec.md](../spec.md) §8 and
[data-model.md](../data-model.md) §Open items in full, and follow those. Do not guess.

## Data delta

| Column | Type | Constraints | Change |
|---|---|---|---|
| `coach_exercises.*` | — | per T1's schema | rows inserted (seed data, not a schema change) |
| `coach_accepted_variants.*` | — | per T1's schema | rows inserted |
| `coach_wrong_variants.*` | — | per T1's schema | rows inserted |

— `data-model.md §Entities, abridged` · full text: [data-model.md](../data-model.md)

## API contract

Internal — no API surface.

## Acceptance criteria

### AC-01 — happy path (content-availability half)

> if the tense is unlocked but has no authored exercises yet, the coach still shows the rule
> explanation, with practice marked as not yet available, rather than hiding the tense or erroring
>
> — `spec.md §5, AC-01, abridged` · full text: [spec.md](../spec.md)

This task's DoD is what keeps that edge case rare in practice (every tense gets ≥1 exercise) while
still letting it occur legitimately for a tense this task doesn't fully cover.

## Checklist

- [ ] `src/lib/game/coach-content-dataset.ts` (new, modeled on `verb-dataset.ts`'s literal-array
      style): one entry per tense (8 total) with `{ tense, verbId-by-infinitive, person, type,
      prompt, order, acceptedVariants: string[], wrongVariants: { variant, category }[] }`.
- [ ] Cover at minimum `presente` and `passato_prossimo` (the compound-tense case, AC-04b) with a
      `full_sentence` exercise exercising the auxiliary+participle-as-one-target rule.
- [ ] `src/db/seed.ts`: add a guarded block (same `count(*) === 0` idempotent pattern already used
      for `verbs`/`gameLevels`) that inserts `coach-content-dataset.ts`'s rows into
      `coach_exercises` → captures each inserted exercise's `id` → inserts its
      `coach_accepted_variants`/`coach_wrong_variants` rows against that id.
- [ ] Run the seed against a local `verbi.db` and manually verify (per spec §6 NFR "Accuracy at
      launch" pre-ship QA gate) that every seeded accepted variant is actually accepted and every
      wrong variant produces its intended category when played through the real coach screen.

## Edge cases

| Case | Behaviour |
|---|---|
| Seed re-run on a DB that already has coach content | idempotent — matches the existing `count(*) === 0` guard pattern, no duplicate rows |
| A tense this task doesn't deepen beyond the minimum | still shows the rule + the one seeded exercise — never the "no exercises" edge case for that tense |

## Definition of Done

- [ ] Seed inserts succeed and are idempotent on re-run.
- [ ] Manual QA pass (spec §6 NFR) confirms 0 false negatives across every accepted variant seeded
      by this task.
- [ ] every Hard Rule inlined above still holds (no placeholder/lorem content — real, correct
      Italian grammar content only)
- [ ] lint + vet clean
