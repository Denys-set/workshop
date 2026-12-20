---
id: T15
title: "Make POST /api/coach/[tense]/answer's params typing consistent with the GET route + pages"
layer: "ports"
deps: []
blocks: []
acs: []
files_hint: ["src/app/api/coach/[tense]/answer/route.ts"]
owner: "Denys Kubrakov"
estimate: "XS"
context_budget: "XS"
origin: "review-2026-12-19"
status: "done"
step: "COMMIT"
---

# T15 — `params` typing consistency on the POST answer route

## Why this task exists

`review-2026-12-19.md` (stage-2, quality, non-blocking) found that
`src/app/api/coach/[tense]/answer/route.ts` types its route `params` as a plain
`{ tense: string }` while `src/app/api/coach/[tense]/route.ts` and both `page.tsx` files type it as
`Promise<{ tense: string }>` and `await` it. Both compile under Next 14.2, but it's an internal
inconsistency within the same feature — bundled into this follow-up as a one-line fix rather than
deferred, since it's trivial and touches only this one route file.

## Fix shape

Change `answer/route.ts`'s handler signature to match the majority pattern already used elsewhere
in this diff: `params: Promise<{ tense: string }>`, then `const { tense } = await params;` at the
top of the handler — no other behavior change.

## Checklist

- [x] `src/app/api/coach/[tense]/answer/route.ts`: `params` typed as `Promise<{ tense: string }>`,
      awaited, same shape as `src/app/api/coach/[tense]/route.ts`.
- [x] No change to the handler's request/response behavior. `vet` (`tsc --noEmit`) caught 10
      call sites in `answer/route.test.ts` that passed a plain `{ tense }` object — the type
      system, not a behavior test, forced this: updated them to `Promise.resolve({ tense })`,
      matching the convention `route.test.ts` (the GET route's tests) already uses. No assertion
      was weakened or removed.

## Definition of Done

- [x] This is a type-signature consistency change with no new observable behavior — there is no
      RED/GREEN pair to pin; the proof is that the full suite (130 tests) and `vet` stay clean
      before and after.
- [x] lint — unusable in this repo (no ESLint config; `next lint` prompts to interactively
      scaffold one) — pre-existing condition, not introduced by this task; skipped with a warning
      per the gate protocol. vet clean (`npx tsc --noEmit`).
