---
status: draft
feature_size: "M"
updated_at: "2026-12-19"
---

# UX flows — grammar-tutor

> User flows for every UI-touching §4 user story, produced by `ux-flows` (after `clarify`, before
> `design`) and read by `design` (evidence for the target-surface + UI-architecture decisions),
> `sequences` (UI-driven flows align on SCR ids), `screens` (details every inventory row) and
> `plan-tests` (the e2e-through-UI paths). **Always markdown + mermaid `flowchart`**, whatever the
> design tool — this artifact is flow-altitude, not visual design.

## Platform decisions

- **Posture:** responsive-both — `docs/design-system.md` does not exist yet in this repo (noted
  gap; recommend `/sdd:design-system`). Posture is instead taken from the repo's existing screens
  (`src/app/map`, `src/app/profile`, `src/app/review`, `src/components/game/play-client.tsx`) —
  all single-column, Tailwind-responsive layouts with no separate mobile/desktop build. Confirmed
  with the owner (2026-12-19).
- **Navigation shape:** the coach is a new top-level flow, not a dialog/wizard — a tense list
  (`/coach`) linking to a per-tense session page (`/coach/[tense]`), mirroring the existing
  `/review` nav item's pattern (`src/components/app-header.tsx` `NAV`). A new "Coach" nav entry is
  added to `AppHeader`'s `NAV` array — this is the only new entry point; there is no deep link from
  the level map itself in v1 (open item, not blocking: can be added later without changing the SCR
  contract).
- **Modality:** the exercise loop (prompt → submit → verdict → next) advances in place on the same
  screen (`SCR-02`), the same pattern `PlayClient`/`QuestionCard`/`Feedback` already use for the
  existing drill flow — no modal, no page navigation per exercise.

## Screen inventory

| ID | Screen | Purpose | Entry | Exit |
|---|---|---|---|---|
| SCR-01 | Coach tense list (`/coach`) | Lists every tense the game teaches; unlocked ones are selectable, locked ones show their name + which level unlocks them (US-05) | `AppHeader` "Coach" nav link | Selecting an unlocked tense → SCR-02; selecting a locked tense stays on SCR-01 (inline hint, no navigation) |
| SCR-02 | Coach session (`/coach/[tense]`) | Shows the rule explanation for the tense (AC-01) and runs the practice-exercise loop: prompt → submit → verdict (correct / wrong + category) → next prompt (AC-02–AC-05) | SCR-01 (unlocked tense selected) | Back to SCR-01 (nav/back); exercises exhausted → stays on SCR-02 showing rule only; tense becomes locked mid-session → SCR-02 shows the same blocked state as a direct-locked visit (AC-06) |

## Flows

### Flow: US-01 — Review a rule anytime

```mermaid
flowchart TD
    A[SCR-01 Coach tense list] -->|selects a tense| B{tense unlocked?}
    B -->|no| A2[SCR-01 inline unlock hint]
    B -->|yes| C[SCR-02 Coach session]
    C --> D{exercises authored for this tense?}
    D -->|yes| E[SCR-02 rule explanation + first exercise prompt]
    D -->|no| F[SCR-02 rule explanation, practice marked not yet available]
```

The Player opens the coach tense list (SCR-01) and picks a tense. If it isn't unlocked yet, nothing
navigates — SCR-01 shows an inline hint naming which level unlocks it (the AC-06 check, since
opening the coach is itself a fetch the server gates). If it is unlocked, the Player lands on the
coach session screen (SCR-02), which always shows the rule explanation sourced from `grammar.ts`
(AC-01); if the tense has at least one authored exercise, the first prompt shows below the rule,
otherwise the screen shows the rule alone with practice explicitly marked "not yet available"
(AC-01's edge case) rather than hiding the tense or erroring.

### Flow: US-02 — Practice a single-word exercise

```mermaid
flowchart TD
    A[SCR-02 single-word exercise prompt] -->|submits answer| B{tense still unlocked?}
    B -->|no| C[SCR-02 blocked, shows unlock hint]
    B -->|yes| D{answer matches an accepted variant?}
    D -->|yes| E[SCR-02 correct, advances to next prompt]
    D -->|no, matches a wrong-variant| F[SCR-02 wrong + named mistake category + correct answer revealed]
    D -->|no, matches nothing authored| G[SCR-02 wrong + other-fallback category + correct answer revealed]
    F --> H[SCR-02 advances to next prompt]
    G --> H
```

On SCR-02's exercise prompt, the Player types and submits a single-word conjugated form. The server
re-checks the unlock state on every submit, not only on open (AC-06) — if the tense was unlocked
when the screen loaded but is no longer (a very rare mid-session edge case), the screen shows the
same blocked state as opening a locked tense directly. Otherwise grading runs server-side: a match
against an accepted variant confirms correct and advances to the next prompt (AC-02); a match
against an author-tagged wrong variant marks it wrong, names the mistake category, reveals the
correct answer, and advances (AC-04); an answer matching neither list still gets a category — the
"other" fallback — rather than a bare "incorrect" (AC-05).

### Flow: US-03 — Practice a full-sentence exercise

```mermaid
flowchart TD
    A[SCR-02 full-sentence exercise prompt] -->|submits answer| B{tense still unlocked?}
    B -->|no| C[SCR-02 blocked, shows unlock hint]
    B -->|yes| D{answer matches an accepted sentence variant?}
    D -->|yes| E[SCR-02 correct, advances to next prompt]
    D -->|no| F{mismatch is in the conjugated verb target?}
    F -->|yes| G[SCR-02 wrong + named starter category + correct sentence revealed]
    F -->|no, elsewhere in the sentence| H[SCR-02 wrong + other-fallback + correct sentence revealed]
    G --> I[SCR-02 advances to next prompt]
    H --> I
```

Same screen and same server-authoritative model as US-02, but the prompt is a full sentence and the
match is against an author-curated list of accepted exact sentence variants (AC-03), not fuzzy
matching. When the answer is wrong, the mistake-category check looks only at the sentence's
conjugated verb target (for a compound tense, the auxiliary + past participle count as that one
target) — a wrong auxiliary or participle still gets a named starter category, but a mismatch
anywhere else in the sentence falls back to "other" even if the verb itself was correct (AC-04b).

### Flow: US-04 — Understand a specific mistake

```mermaid
flowchart TD
    A[SCR-02 wrong-answer verdict] --> B{matches more than one starter category?}
    B -->|no| C[SCR-02 shows the one matching category]
    B -->|yes| D[SCR-02 shows the higher-precedence category: wrong auxiliary-agreement > wrong stem-irregular > wrong ending > typo]
    C --> E[SCR-02 reveals the correct answer, advances to next prompt]
    D --> E
```

This flow is the shared "wrong-answer resolution" step both US-02 and US-03 funnel into once an
answer is marked wrong — it is drawn separately because AC-04's precedence rule is its own
decision, not incidental to either exercise type. When an author-tagged wrong variant matches more
than one starter category at once, the coach always shows exactly one — picked by the fixed
precedence wrong auxiliary-agreement > wrong stem-irregular > wrong ending > typo, so a genuine
grammar mistake is never shown as a mere typo (AC-04). Either way the Player sees the category,
then the correct answer, then moves on to the next exercise without retrying the same one.

### Flow: US-05 — Coach respects unlock progression

```mermaid
flowchart TD
    A[SCR-01 Coach tense list] --> B{tense unlocked?}
    B -->|yes| C[SCR-01 tense is selectable]
    B -->|no| D[SCR-01 tense name + unlock-level hint shown, not selectable]
    D -->|Player tries anyway / direct link| E[SCR-02 blocked, same unlock-level hint, no rule or exercise content served]
    C -->|opens coach, later re-submits after tense re-locks| F{still unlocked at request time?}
    F -->|yes| G[SCR-02 request proceeds normally]
    F -->|no| E
```

The tense list (SCR-01) never hides a locked tense — it shows the name and which level unlocks it,
the same way the existing level map shows locked levels, so there's no spoiler-by-omission (US-05).
A locked tense isn't clickable into a real session; if the Player reaches the session URL directly
anyway (a stale link, manual URL edit), SCR-02 shows the identical blocked state instead of any
rule or exercise content — the server enforces this on every coach-content and answer-submit
request, not only when the screen first opens (AC-06).

## AC coverage

| AC | Shown by | Notes |
|---|---|---|
| AC-01 | Flow US-01 → `C`/`D`/`E`/`F` | Happy path + the no-exercises-yet edge case |
| AC-02 | Flow US-02 → `D` yes branch | Single-word correct-answer confirm + advance |
| AC-03 | Flow US-03 → `D` yes branch | Full-sentence correct-answer confirm |
| AC-04 | Flow US-02 → `F`/`G` branch; Flow US-03 → `F`(yes)/`G` branch; Flow US-04 (precedence detail) | Wrong-answer naming + precedence lives in US-04, exercise-type branches in US-02/US-03 |
| AC-04b | Flow US-03 → `F` decision (verb-target vs elsewhere) | Full-sentence-only rule; single-word has no "elsewhere in the sentence" case |
| AC-05 | Flow US-02 → `D` no-match branch; Flow US-03 → `F` no branch | "Other" fallback always applied, never a bare "incorrect" |
| AC-06 | Flow US-01 → `B` branch; Flow US-05 (full flow) | Enforced on both the open-coach and submit-answer requests, per sad.md §6 |
| AC-07 | N/A — non-runtime | Content-consistency invariant (coach and per-level intro import the same `grammar.ts` keyed entries); no UI flow or branch to diagram, per sad.md §6 "Coverage note" |
