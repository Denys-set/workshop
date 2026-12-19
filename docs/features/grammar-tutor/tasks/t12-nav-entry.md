---
id: T12
title: "Add \"Coach\" entry to AppHeader nav"
layer: "wiring"
deps: ["T9", "T11"]
blocks: []
acs: []
files_hint: ["src/components/app-header.tsx"]
owner: "Denys Kubrakov"
estimate: "S"
context_budget: "S"
status: "done"
step: "COMMIT"
---

# T12 — Add "Coach" entry to AppHeader nav

## Place in the sequence

- **Blocked by:** T9 — SCR-01 (`/coach`) must exist as a real destination, T11 — SCR-02 must exist
  (the nav link's target tree). **Blocks:** none — leaf task. **Wave:** 7 (final).
- **Lane:** own lane — single-file change.

## Why (user story)

> **As a** Player
> **I want** to review a grammar rule/tense I've already unlocked
> **So that** I can revisit it without replaying a level
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

This task is the one new entry point into the whole feature — without it, `/coach` is unreachable
from the app's normal navigation.

## Inlined context

> **Navigation shape:** the coach is a new top-level flow, not a dialog/wizard — a tense list
> (`/coach`) linking to a per-tense session page (`/coach/[tense]`), mirroring the existing
> `/review` nav item's pattern (`src/components/app-header.tsx` `NAV`). A new "Coach" nav entry is
> added to `AppHeader`'s `NAV` array — this is the only new entry point; there is no deep link from
> the level map itself in v1.
>
> — `ux-flows.md §Platform decisions — Navigation shape, verbatim` · full text: [ux-flows.md](../ux-flows.md)

**Repo convention (source code):** `src/components/app-header.tsx`'s `NAV` array is
`[{ href: "/map", label: "Map" }, { href: "/review", label: "Review" }, { href: "/leaderboard",
label: "Leaderboard" }, { href: "/profile", label: "Profile" }, { href: "/settings", label:
"Settings" }]`, rendered via `NAV.map((n) => <Link key={n.href} href={n.href}>{n.label}</Link>)`.

**Fallback:** insufficient or contradicted by the code → read [ux-flows.md](../ux-flows.md)
§Platform decisions and `src/components/app-header.tsx` in full, and follow those. Do not guess.

## Data delta

No DB changes.

## API contract

Internal — no API surface.

## Acceptance criteria

<!-- No AC of its own — this is the navigation entry point ux-flows.md designates for US-01..05,
not an observable behaviour spec §5 states a Given/When/Then for. -->

## Checklist

- [ ] `src/components/app-header.tsx`: add `{ href: "/coach", label: "Coach" }` to the `NAV` array,
      placed after `"Map"` (matching `/review`'s position as the next content-review-style entry).

## Edge cases

| Case | Behaviour |
|---|---|
| (none — static nav array) | — |

## Definition of Done

- [ ] "Coach" link renders in `AppHeader` and navigates to `/coach`.
- [ ] lint + vet clean
