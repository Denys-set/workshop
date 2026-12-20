---
status: living
updated_at: "2026-12-20"
---

# Roadmap — Verbi

> **A decomposition, not a promise.** The overall idea broken into incremental steps: what each
> step is, where it comes from, how big it is — or that nobody has looked at it yet — and in which
> order, and parallel lanes, we walk them. **No dates** (except shipped history), **no scores** —
> order is the prioritization. The *solution* for any step lives in its `docs/features/<slug>/`
> spec, not here.

## Destination

Players can open a grammar coach screen that explains any Italian tense/rule the game teaches, practice it with full-sentence exercises graded against curated accepted answers, and get a specific explanation of which category of mistake they made when they're wrong.

## Steps

| # | Step | Source | Size | Status |
|---|---|---|:---:|---|
| 1 | Grammar coach screen — new screen reusing `grammar.ts` as the sole rule-content source, navigable outside a level attempt | idea-brief.md §7 Recommendation | S | shipped → [`docs/features/grammar-tutor/`](./features/grammar-tutor/spec.md) |
| 2 | Mistake-category data model — add an error-type dimension (wrong ending / wrong stem-irregular / wrong auxiliary-agreement / typo) to grading + progress | idea-brief.md §6 Risks | S | shipped → [`docs/features/grammar-tutor/`](./features/grammar-tutor/spec.md) |
| 3 | Full-sentence exercises + accepted-variant grading — authored sentence exercises slotted into the coach screen, graded against curated accepted variants | idea-brief.md §5 Out of scope | M | shipped → [`docs/features/grammar-tutor/`](./features/grammar-tutor/spec.md) |
| 4 | Per-category mistake feedback — classify a wrong exercise answer into a starter category and explain it | idea-brief.md §1 Raw idea | S | shipped → [`docs/features/grammar-tutor/`](./features/grammar-tutor/spec.md) |

## Not yet specified

<!-- none — every step above is concretely specifiable today; the two open items below are owner
decisions, not technical unknowns, so they live in Open decisions instead of here. -->

## Out of scope

- Dynamic/LLM-generated explanations or exercises — owner decision, static content stays offline-friendly and predictable (idea-brief.md §5)
- Free-form/open-ended AI chat (idea-brief.md §5)
- Voice input or pronunciation grading (idea-brief.md §5)
- Fuzzy / edit-distance grading for full-sentence answers — exact-match against curated accepted variants instead (idea-brief.md §5)

## Open decisions

| # | Question | Type | Owner | Blocks |
|---|---|:---:|:---:|:---:|
| D1 | Launch tense coverage: all nine tenses `grammar.ts` already defines, or a narrower subset for v1? | grilling | human | 1, 3 |
| D2 | Is the starter four-category mistake list (wrong ending / wrong stem-irregular / wrong auxiliary-agreement / typo) final for v1, or should it change? | grilling | human | 2, 4 |

## Decisions so far

- Content is fully static and author-curated — no LLM calls at request time → [`docs/idea-brief.md §5`](./idea-brief.md)
- Full-sentence exercises grade against an author-curated accepted-variant list, not fuzzy matching → [`docs/idea-brief.md §5`](./idea-brief.md)
- Reuse `grammar.ts` as the single source of truth for rule content rather than a second, decoupled content system → [`docs/idea-brief.md §7`](./idea-brief.md)

## Dependency graph

```mermaid
flowchart LR
  s1["1 · Grammar coach screen"] -->|same screen, exercises slot in| s3["3 · Sentence exercises + grading"]
  s2["2 · Mistake-category data model"] -->|category dimension needed before classifying| s4["4 · Mistake feedback"]
  s3 -->|need real exercise answers to classify| s4
```

## Execution path

| Wave | Steps | Zone per step (why parallel-safe) | Unlocks |
|:---:|---|---|---|
| 1 | 1 ∥ 2 | 1: `src/components/game/grammar-coach/` (new) · 2: `src/db/schema.ts` (existing, modified) — disjoint | 3 |
| 2 | 3 | `src/components/game/grammar-coach/` (new, extended) + `src/lib/game/` (existing) | 4 |
| 3 | 4 | `src/lib/game/` (existing) + `src/components/game/grammar-coach/` (new) | — |

## Shipped

| Step | Shipped | Link |
|---|---|---|
| 1, 2, 3, 4 | 2026-12-20 | [Changelog](./features/grammar-tutor/changelog.md) |
