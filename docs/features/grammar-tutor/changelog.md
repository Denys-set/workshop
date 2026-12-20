# Changelog — grammar-tutor

## grammar-tutor — Grammar coach: on-demand rule review, full-sentence practice, and named mistake feedback

**What:** Players can now open a "Coach" screen (linked from the app header) for any tense they've
already unlocked in the level map. It shows the same rule explanation as the per-level intro, then
walks them through authored exercises — both single conjugated forms and full-sentence prompts.
A correct answer advances to the next exercise; a wrong answer reveals the correct form and names
*why* it was wrong — one of four starter mistake categories (wrong ending / wrong stem-irregular /
wrong auxiliary-agreement / typo) or a general "other" fallback — instead of just restating the
answer.

**Why:** Players asked for grammar help that goes deeper than the existing per-level intro and
mistake-replay deck (see [spec](spec.md) §1). The approach keeps content fully static and
author-curated rather than taking on an LLM dependency — [ADR-0001](adr/0001-store-coach-content-in-dedicated-drizzle-tables.md)
adds dedicated Drizzle tables for exercises/accepted-variants/wrong-variants instead of overloading
`grammar.ts`, and [ADR-0002](adr/0002-split-coach-content-and-grading-into-separate-endpoints.md)
splits content-fetch from answer-grading into two endpoints so the accepted-answer lists never
reach the client (same server-authoritative grading model as the rest of the game).

**How to use:** `GET /api/coach/{tense}` returns the rule + next exercise (403 `coach.tense_locked`
if the tense isn't unlocked yet, per [openapi.yaml](contracts/openapi.yaml)). `POST
/api/coach/{tense}/answer` grades one answer and returns `{ correct, category, revealedAnswer,
nextExercise }`. Both routes re-check the same per-tense unlock walk the level map already uses —
no new unlock concept. A "Coach" link in the app header (`src/components/app-header.tsx`) is the
Player-facing entry point.

**Operational notes:**
- Migration: `drizzle/0002_coach_tables.sql` (adds `coach_exercises`, `coach_accepted_variants`,
  `coach_wrong_variants`) — already applied and promoted on this branch; run `npm run db:migrate`
  on deploy. Rollback: the paired `down.sql` under `docs/features/grammar-tutor/migrations/` drops
  the three tables (no production data depends on them yet).
- Content: v1 exercises/variants for all 8 non-mixed tenses are seeded via `npm run db:seed`
  (`src/lib/game/coach-content-dataset.ts`). Two content-accuracy items are deferred to a pre-ship
  manual QA pass — see spec.md §8 (category-value validation; one mis-tagged participle-agreement
  example in the seed dataset).
- Feature flag: none — ships enabled for all Players once a tense is unlocked.

**Acceptance criteria delivered:** AC-01 (on-demand rule review, incl. the no-exercises-yet case),
AC-02 (server-authoritative single-word grading), AC-03 (full-sentence grading against authored
accepted variants), AC-04 (named mistake category with fixed precedence, reveal-and-advance),
AC-04b (verb-target-only classification, including the both-wrong-but-verb-still-named edge case),
AC-05 ("other" fallback — every wrong answer always gets a category), AC-06 (server-side unlock
gate on every coach request), AC-07 (coach and per-level intro share one content source, so a
correction to `grammar.ts` can't diverge between the two surfaces).
