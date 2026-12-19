---
status: Draft
owner: "Denys Kubrakov"
updated_at: "2026-12-19"
depth: "medium"
---

# Idea brief — grammar-tutor

## 1. Raw idea

хочу добавить фигу, которая обїясняет правило на итал, потом может давать упражнения и обяснять ошибки

## 2. Problem

Verbi-game currently teaches Italian verb conjugation through single-word drills. Learners get a
short rule briefing before each level (`src/lib/game/grammar.ts` + `grammar-intro.tsx`) and can
replay their wrong answers via the mistake-review deck, but neither explains *why* an answer was
wrong, and neither tests full sentences — only one conjugated verb form per question. Owner-reported:
players have asked for more grammar help beyond the per-level intro and the raw error replay.

## 3. Users

Same existing player base — people already progressing through the level map with a saved account —
who want to go deeper on a grammar point than the per-level intro gives them, including full-sentence
practice. No new user segment.

## 4. Why now

Owner-reported: driven by user feedback (players want more than conjugation drills) and by the goal
of using this feature as the workshop's spec-driven-development practice case.

## 5. Out of scope

- Dynamic/LLM-generated explanations or exercises — content is static and authored, not generated
  at request time (owner decision, chosen over an LLM-backed tutor to stay offline-friendly and
  predictable).
- Free-form/open-ended AI chat.
- Voice input or pronunciation grading.
- An exhaustive taxonomy of every possible mistake type — v1 ships a narrow starter set of mistake
  categories (e.g. wrong ending / wrong stem-irregular / wrong auxiliary-agreement / typo), expandable
  later rather than built all at once.
- Fuzzy / edit-distance grading for full-sentence answers — sentences are graded against an
  author-curated list of accepted exact variants (covering things like optional subject pronouns),
  not approximate matching.

## 6. Risks

- No mistake-category dimension exists in the data today — grading is a single string-equality
  compare (`src/lib/game/answer.ts`) and `wrongCount` in `src/db/schema.ts` has no error-type column.
  Source-verified (file inspection). Consequence: authoring per-category feedback requires building a
  classifier as new, in-scope work, not just content — mitigated by narrowing the v1 category list
  (§5) so the classifier stays small.
- Full-sentence exercises graded by naive exact-match would reject valid variants (optional pronouns,
  word order) — source-verified against the single-`expected`-string question/grading model in
  `src/lib/game/question.ts` and `answer.ts`. Mitigated by the accepted-answer-list decision (§5)
  instead of fuzzy matching, keeping the existing server-authoritative exact-match philosophy intact.
- A fully decoupled new flow risks duplicating `src/lib/game/grammar.ts` (already the authored
  rule+example source) and the existing review-session mistake-replay loop, letting grammar content
  drift into contradicting copies over time — source-verified (file inspection). Mitigated by the
  decision to reuse `grammar.ts` as the single source of truth and build the new exercises/mistake
  layer on top of it rather than re-authoring rules.
- Weakest remaining assumption: that an author-curated accepted-variant list per full-sentence
  exercise is tractable to write within the workshop's timeframe. Assumption, unconfirmed — a sizing
  question for `specify`/`roadmap`, not a blocker to starting.

## 7. Recommendation

Build a new "grammar coach" flow — a separate screen from the existing per-level grammar intro —
that reuses `grammar.ts` as the source of truth for rule explanations and extends it with authored
exercises and mistake feedback on top, rather than re-authoring rule content in a second place.
Content is fully static (no LLM calls). V1 ships a narrow starter set of mistake categories (wrong
ending / wrong stem-irregular / wrong auxiliary-agreement / typo) instead of an unbounded taxonomy,
and full-sentence exercises are graded against an authored list of accepted exact variants rather
than fuzzy matching.

Major tradeoff: narrower mistake-category and sentence-variant coverage at launch than the original
"all possible mistakes" framing, in exchange for an authoring scope that's actually boundable and
grading that won't falsely reject valid student answers.

Rejected alternatives: dynamic LLM-generated explanations (explicitly ruled out by the owner in
favor of static content); a fully separate content system decoupled from `grammar.ts` (ruled out —
duplication/drift risk found during stress-test).

Outcome: **ready-for-specify**.

## 8. Open questions

- Exact v1 list and labels for mistake categories beyond the starter set named above — nonblocking,
  resolve during `specify`. Owner: Denys Kubrakov.
- Which grammar topics/tenses the new flow covers at launch (all nine tenses the game already teaches,
  or a subset) — nonblocking, a sizing question for `specify`/`roadmap`. Owner: Denys Kubrakov.
