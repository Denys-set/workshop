# Tracker — grammar-tutor

> Status of every task in the epic. `implement` updates **Status** and **Step** after every
> subagent it runs (and commits them with the task), so this table shows where the run is right now.
> Status: `todo` · `in_progress` · `blocked` · `review` · `done`.
> Step: `SELECT` · `RED` · `GREEN` · `REFACTOR` · `GATE` · `REVIEW` · `COMMIT` (`—` before the task starts).
> A `blocked` row carries its reason in Step, e.g. `GATE — lint red after 3 retries`.

| # | Task | Layer | Owner | Estimate | Blocked by | Status | Step |
|---|---|---|---|---|---|---|---|
| T1 | Schema + promote staged migrations | migration | Denys Kubrakov | S | — | done | COMMIT |
| T2 | Mistake-category classification | domain | Denys Kubrakov | M | — | done | COMMIT |
| T3 | `coach-repo.ts` Drizzle queries | infra | Denys Kubrakov | M | T1 | done | COMMIT |
| T4 | `getCoachContent` app composition | app | Denys Kubrakov | M | T3 | done | COMMIT |
| T5 | `gradeCoachAnswer` app composition | app | Denys Kubrakov | L | T2, T3 | done | COMMIT |
| T6 | `GET /api/coach/[tense]` route | ports | Denys Kubrakov | S | T4 | done | COMMIT |
| T7 | `POST /api/coach/[tense]/answer` route | ports | Denys Kubrakov | S | T5 | done | COMMIT |
| T8 | No-leak response-shape contract test | tests | Denys Kubrakov | S | T6, T7 | done | COMMIT |
| T9 | SCR-01 coach tense list screen | ui | Denys Kubrakov | M | — | done | COMMIT |
| T10 | Coach exercise client widget | ui | Denys Kubrakov | M | T7 | done | COMMIT |
| T11 | SCR-02 session page shell | ui | Denys Kubrakov | M | T4, T10 | done | COMMIT |
| T12 | AppHeader "Coach" nav entry | wiring | Denys Kubrakov | S | T9, T11 | done | COMMIT |
| T13 | Seed minimal v1 content (8 tenses) | migration | Denys Kubrakov | M | T1 | done | COMMIT — manual QA pass (spec §6 NFR) still pending before ship |
| T14 | Fix AC-04b "both wrong" classification (review follow-up) | app | Denys Kubrakov | S | — | done | COMMIT |
| T15 | `params` typing consistency on POST answer route (review follow-up) | ports | Denys Kubrakov | XS | — | done | COMMIT |
| T16 | Guard span projection against length-divergent answers (review follow-up) | app | Denys Kubrakov | XS | — | done | COMMIT |

**Total:** 16 tasks, ~1-2 sprints (solo developer, per sad.md §2 Organisational — no dated effort
budget; this is a rough sizing, not a commitment). T14/T15 added 2026-12-19 from
`_review/review-2026-12-19.md`'s "Fix now" findings. T16 added 2026-12-20 from
`_review/review-2026-12-20.md`'s "Fix now" finding.
