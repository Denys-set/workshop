---
status: Draft
owner: "Denys Kubrakov"
reviewers: ["Tech Lead", "Security Lead"]
updated_at: "2026-12-19"
feature_size: "M"
target_surfaces: [backend-service, web-frontend]  # filled in §4. Read (never re-derived) by api/sequences/tasks/plan-tests/review → _shared/surfaces.md
---

# Software Architecture Document — grammar-tutor

<!-- 12 Arc42 sections. Empty section → <!-- N/A: <one-line reason> -->. -->
<!-- C4 Context (L1) lives inline in §3. C4 Container (L2) lives inline in §5. -->
<!-- Numbers in §10 come VERBATIM from spec.md §6 NFR — no inventing, no rounding. -->

## 1. Introduction and goals

**Intent.** Grammar coach is a new, on-demand flow for Italian-verb Players that lets them review a
rule/tense they've already unlocked in the level map, practice single-word and full-sentence
exercises, and get a specific, named mistake-category explanation when they're wrong — all from the
same authored `grammar.ts` content the per-level intro already uses, with no dynamic/LLM-generated
text.

**Top-3 quality goals (1-liners; full scenarios in §10):**

1. Low-latency interactive response — ≤200ms p95 opening the coach, ≤100ms p95 grading an answer
   (server round-trip included).
2. Deterministic, server-authoritative grading — 0 known false negatives at launch QA across
   authored accepted-variant sets; accepted-answer lists and mistake-category rules never ship to
   the client.
3. Single-source content consistency — the coach and the per-level intro always render the exact
   same keyed `grammar.ts` entries; no duplicated or divergent content copies (AC-07).

**Stakeholders.**

| Role | Interest | Sign-off owner? |
|---|---|---|
| Player | Reviews rules on demand, practices exercises, gets mistake feedback | No |
| Tech Lead | SAD approval | Yes |
| Security Lead | Reviews AuthZ reuse + answer-key confidentiality (spec §6.1) | Yes |

<!-- Decision overrides (¶4) — populated by the critic resolution loop, empty otherwise. -->

## 2. Constraints

**Technical.**
- TypeScript 5.6.3 (`tsconfig.json:3`), Node via Next.js 14.2.18 App Router.
- React 18.3.1 + React DOM 18.3.1, TanStack Query 5.59.20 (server sync), Zustand 5.0.1 (client run
  state), Zod 3.23.8 + React Hook Form 7.53.2 (forms/validation), Tailwind CSS 3.4.15, Vitest 2.1.5.
- Drizzle ORM 0.36.4 over `better-sqlite3` 11.5.0 (`verbi.db`, WAL mode, foreign keys ON).
- Architecture convention — layered-by-folder, no DI container, no repository/service layer: routes
  (`src/app/`) → domain/app libs (`src/lib/*`) → DB (`src/db/`), direct function imports only
  (`docs/architecture-map.md` §Conventions).

**Organisational.**
- No hard deadline or effort budget quoted in spec — grammar-tutor is the workshop's
  spec-driven-development practice case, not a dated commercial deliverable. Flagged as a §11 open
  item rather than inventing a number.
- Team composition: solo developer (Denys Kubrakov) — no cross-team handoff.

**Conventions.**
- `docs/architecture-map.md` §Conventions is authoritative.
- IDs: SQLite `autoIncrement` primary keys everywhere, no UUIDs.
- Error handling: Zod `safeParse` + `{ error: string }` in server actions; API routes return
  `NextResponse.json({ error }, { status })`; pure game functions return `null`/non-throwing results
  instead of throwing; no try/catch — unhandled exceptions bubble to Next.js's default 500.

**Regulatory / external.**
- Data classification: internal (spec §6.1) — practice content + mistake stats tied to an existing
  Player account, not public/regulated.
- No new PII fields, no new authorization boundary — security review verdict is N/A per spec §6.1.

## 3. Context and scope

Grammar coach lets a logged-in Player review an already-unlocked Italian grammar rule/tense and
practice authored exercises (single-word + full-sentence) with mistake-category feedback, as a new
flow inside the existing Verbi game app. There are no external systems — content is static and
authored (spec §3 Non-goals), and the feature introduces no new third-party dependency.

<!-- brownfield: existing Next.js app (webapp) + domain-logic lib (gamelib) over a SQLite datastore
     (Drizzle ORM), per docs/architecture-map.md; grammar coach extends these, no new container. -->

**External systems (in / out):**

| Actor or system | Type | Interaction |
|---|---|---|
| Player | Person | Reviews rules, practices exercises, reads mistake-category feedback |

**C4 Context (L1):**

```mermaid
C4Context
    title grammar-tutor — System Context

    Person(player, "Player", "Reviews an unlocked grammar rule and practices exercises")
    System(verbi, "Verbi game", "Conjugation-drill game; grammar coach is a new flow inside it")

    Rel(player, verbi, "Opens coach, submits exercise answers", "HTTPS, browser")
```

## 4. Solution strategy

**Target surface(s):** `backend-service`, `web-frontend` — both realized inside the existing Next.js
"webapp" container (no new container), matching every other feature in this codebase (a page +
API routes together). No ADR: the alternative (a separately deployable backend) is ruled out by the
repo's existing convention of no internal API boundary.

**UI-architecture (web-frontend):** Hybrid — an SSR server component renders the rule explanation
(modelled on `src/app/profile/page.tsx`), composed with a client component for the exercise loop
(Zustand client run-state + TanStack Query server sync, modelled on
`src/components/game/play-client.tsx`). No ADR: this is the repo's standing pattern for every
interactive screen, not a new choice.

**Top strategic choices (the seeds for ADRs):**

1. **Dedicated Drizzle tables for coach content** — new `coachExercises` /
   `coachAcceptedVariants` / `coachWrongVariants` tables hold exercises, accepted answer variants,
   and author-tagged wrong-variant → mistake-category mappings, seeded via a drizzle-kit migration.
   Chosen over extending `grammar.ts` with TS-literal content because answer-key confidentiality
   (spec §6.1) needs to be structural (columns a query can simply not select), not a per-request
   filtering step over an imported module. → **ADR-0001**.
2. **Content-fetch and grading split into separate endpoints** — a content route returns only the
   rule explanation + exercise prompt; a separate submit route performs the accepted/wrong-variant
   lookup and mistake-category classification server-side, returning only the verdict + category
   label. Chosen over one endpoint with client-side filtering because AC-02's "never ships to the
   client" has to hold even if the UI has a bug. → **ADR-0002**.
3. **Synchronous direct calls, no new integration style** — API routes call directly into a new
   `src/lib/game/coach.ts` (or similar), which queries the new tables via the existing Drizzle
   singleton — no events, no message bus, matching the repo's "direct function imports only"
   convention (§2 Constraints). No ADR: zero legitimate alternative given the existing convention.
4. **No new caching or concurrency control** — coach content is read-mostly and graded per request;
   no optimistic/pessimistic locking or cache tier is introduced, matching the feature's "no new
   backend dependency" availability target (spec §6). No ADR: trivial, no alternative debated.

Each tactical decision in later sections should trace to one of these seeds. Tactical decisions that *contradict* a strategic choice are red flags — surface them in §11.

## 5. Building block view

Layered-by-folder, no DI container, matching the repo's existing style: route handlers
(`src/app/`) call directly into domain/app libs (`src/lib/game/`), which call directly into the
Drizzle singleton (`src/db/`). Grammar coach extends this same layering rather than introducing a
new one — a new `coach.ts` sits beside the existing `grammar.ts` / `question.ts` / `answer.ts`, and
three new tables sit beside the existing schema.

**Internal decomposition:**

```
src/
├── app/
│   ├── (main)/coach/[tense]/page.tsx        # server component: rule explanation shell (SSR)
│   └── api/coach/[tense]/
│       ├── route.ts                          # GET: rule explanation + next exercise prompt
│       └── answer/route.ts                   # POST: grade submitted answer → verdict + category
├── components/game/
│   └── coach-client.tsx                      # client exercise widget (Zustand + TanStack Query)
├── lib/game/
│   ├── coach.ts                               # NEW: content fetch, grading, category precedence
│   ├── grammar.ts                             # existing — reused as-is for rule explanations
│   └── question.ts / answer.ts                # existing — conjugation/grading helpers reused
└── db/
    └── schema.ts                              # + coachExercises, coachAcceptedVariants,
                                                #   coachWrongVariants (ADR-0001)
```

**C4 Container (L2):**

```mermaid
C4Container
    title grammar-tutor — Containers

    Person(player, "Player", "Reviews rules and practices exercises")

    Container_Boundary(verbi, "Verbi game") {
        Container(webapp, "Next.js app", "Next.js 14 App Router + React", "Coach page (SSR) + coach API routes (backend-service + web-frontend surfaces), plus existing pages/routes")
        Container(gamelib, "Game/domain logic", "TypeScript (src/lib/game)", "grammar.ts (existing, reused) + coach.ts (new): content fetch, grading, mistake-category classification")
        ContainerDb(sqlite, "verbi.db", "SQLite via Drizzle ORM", "Existing tables + coachExercises/coachAcceptedVariants/coachWrongVariants (ADR-0001)")
    }

    Rel(player, webapp, "Opens coach, submits answers", "HTTPS, browser")
    Rel(webapp, gamelib, "direct function calls")
    Rel(gamelib, sqlite, "Drizzle queries (better-sqlite3)")
```

## 6. Runtime view

**Critical flow 1: Open the coach for a tense**

```mermaid
sequenceDiagram
    actor Player
    participant Webapp
    participant Gamelib
    participant Sqlite

    Player->>Webapp: opens coach for a tense
    Webapp->>Gamelib: fetch coach content for tense
    Gamelib->>Sqlite: reads unlock state for the tense
    alt tense not unlocked
        Gamelib-->>Webapp: access blocked, unlock-level hint
        Webapp-->>Player: shows which level unlocks it
    else tense unlocked
        Gamelib->>Sqlite: reads rule explanation (grammar.ts) + next exercise prompt
        Sqlite-->>Gamelib: rule content + prompt (no accepted/wrong variants)
        Gamelib-->>Webapp: rule explanation + exercise prompt
        Webapp-->>Player: renders rule + exercise
    end
```

**Critical flow 2: Submit an exercise answer**

```mermaid
sequenceDiagram
    actor Player
    participant Webapp
    participant Gamelib
    participant Sqlite

    Player->>Webapp: submits an answer
    Webapp->>Gamelib: grade submitted answer
    Gamelib->>Sqlite: re-checks unlock state for the tense
    alt tense no longer unlocked
        Gamelib-->>Webapp: access blocked, unlock-level hint
        Webapp-->>Player: shows which level unlocks it
    else tense unlocked
        Gamelib->>Sqlite: reads accepted + wrong-variant rows for the exercise
        alt answer matches an accepted variant
            Gamelib-->>Webapp: correct, next exercise
        else answer matches a wrong-variant
            Gamelib-->>Webapp: wrong, named mistake category (precedence applied), correct answer revealed
        else answer matches no authored variant
            Gamelib-->>Webapp: wrong, "other" fallback category, correct answer revealed
        end
        Webapp-->>Player: shows verdict + category (never the accepted/wrong-variant lists)
    end
```

**Coverage note.** AC-04b (verb-only mistake classification, compound-tense verb-as-one-target
rule) is a classification-logic detail inside Flow 2's wrong-variant/other branches, not a
separate runtime path — no dedicated diagram needed. AC-07 (coach and per-level intro rendering
the same `grammar.ts` content) is non-runtime: both read paths import the same module; there is no
cross-flow interaction to diagram.

## 7. Deployment view

<!-- 🎯 Why: the TOPOLOGY DevOps must know without reading the deploy charts — how many replicas,
     where the background worker lives, AT WHAT NUMBERS we scale.
     📋 Write: 2–3 sentences on topology + monitoring + concrete threshold numbers.
     📌 e.g. «500 authors → partition by quarter» (not «we'll think about scale later»).
     🎯 N/A allowed for XS/S that reuses an existing deployment unit with no change.
     Deployment-diagram scaffold → templates/deployment.md. -->

<!-- N/A: reuses the existing single Next.js deployment unit + verbi.db SQLite instance; no new
     container, datastore engine, replica, or external dependency is introduced by this feature. -->

## 8. Crosscutting concepts

<!-- 🎯 Why: CROSS-CUTTING PATTERNS spanning several modules: logging, errors, authorization, ID
     strategy, events, caching. ⭐ The second-densest section. A pattern inside one module is NOT
     here; a project-wide convention belongs in the convention file.
     📋 Write: a table — concept / convention / where defined. One row per concept.
     📌 e.g. «sortable time-based IDs generated in the app layer» as a default from the convention file. -->

| Concept | Convention | Where defined |
|---|---|---|
| Logging | None beyond Next.js default — no new logging introduced | `docs/architecture-map.md` §Conventions |
| Authentication/Authorization | Existing session-cookie `requireUser()`/`getCurrentUser()` (`src/lib/auth/session.ts`); the coach's unlock check reuses the exact per-tense flag the level map already computes (no new permission model) | spec §6.1 AuthZ/AuthN impact |
| Error handling | Zod `safeParse` + `{ error: string }` in server actions; API routes return `NextResponse.json({ error }, { status })`; pure functions return `null`/non-throwing results; no try/catch | `docs/architecture-map.md` §Conventions |
| ID strategy | SQLite `autoIncrement` primary keys for the new tables, no UUIDs | `docs/architecture-map.md` §Conventions |
| Internationalisation | N/A — single language (English UI copy, Italian content), matching the rest of the app | — |
| Observability | None beyond the app's default — no new tracing/metrics introduced | — |
| Events | N/A — no event system in this repo; direct function calls only | §4 |

## 9. Architecture decisions

<!-- 🎯 Why: the REVERSE INDEX onto the adr/ folder. `ls adr/` gives the files; §9 gives the
     semantics — why they exist, which SAD section they attach to, what status.
     📋 Write: a 4-column table, one row per ADR. Mixed status is fine.
     📌 e.g. «0001 | Store content as a table of typed blocks | Accepted | §4». -->

| # | Title | Status | Section |
|---|---|---|---|
| 0001 | Store coach content in dedicated Drizzle tables | Accepted | §4 |
| 0002 | Split coach content and grading into separate endpoints | Accepted | §4 |

ADR files live under `docs/features/<slug>/adr/NNNN-<title>.md`.

## 10. Quality requirements

<!-- 🎯 Why: the QUALITY TREE — take a goal from §1 and break it into concrete leaves: tests,
     metrics, configs, drills. ⭐ Without §10, §1 is a manifesto. With §10 each declaration maps
     to something PROVABLE.
     📋 Write: per §1 goal — When / Then / How-verify. Numbers from spec §6 NFR VERBATIM (don't
     round ≤250ms to ≤300ms — that's a critic F6 hit).
     📌 e.g. «p95 ≤ 500 ms on a block update, verified by a 100 req/s load test». -->

Each top-3 goal from §1 expanded into a full scenario:

**QG-1. Low-latency interactive response**
- **When:** a Player opens the grammar coach for a tense, or submits an exercise answer.
- **Then:** opening the coach screen is ≤200ms p95 (client perf timing); grading an exercise answer
  is ≤100ms p95, submit-to-confirmation, including the server round-trip since grading is
  server-authoritative — single-session interactive use, no concurrent-load target is set (spec §6).
- **How verify:** client perf timing instrumentation on both interactions.

**QG-2. Deterministic, server-authoritative grading**
- **When:** the pre-ship QA pass runs over every authored accepted-variant set.
- **Then:** 0 known false negatives across the authored accepted-variant sets that ship with v1
  (spec §6); accepted-answer lists and mistake-category rules never appear in any client response
  (ADR-0001, ADR-0002).
- **How verify:** manual QA pass over every authored sentence exercise before ship (spec §6); a
  response-shape test asserting the content-fetch endpoint never serializes accepted/wrong-variant
  fields.

**QG-3. Single-source content consistency**
- **When:** the per-level grammar intro content for a tense is corrected.
- **Then:** a Player who later opens the coach for that same tense sees the corrected content — both
  render from the exact same keyed entries in `grammar.ts`, no duplicate content copies that could
  diverge (AC-07).
- **How verify:** a test (or code review checklist) asserting the coach's content-fetch path imports
  `getGrammar()` from the same `grammar.ts` module the per-level intro uses, with no second copy.

## 11. Risks and technical debt

<!-- 🎯 Why: ⭐ collects EVERYTHING that can break — not only the technical. Without §11 risks get
     discussed at standups and lost; debt lives only in the head of whoever accepted it.
     📋 Write: a risk/debt table — severity — mitigation — owner. Accepted debt in its own block.
     📌 The first risk is often a product risk, not a technical one. That's normal. -->

<!-- Severity literals: Low / Medium / High for regular risks; "Open question" for rows created by
     a Save-as-OQ resolution during the Socratic walk (see references/socratic.md). -->

| Risk / debt | Severity | Mitigation | Owner |
|---|---|---|---|
| Open architectural decision: exact v1 mistake-category labels beyond the starter set | Open question | Resolve before `sdd:tasks`; default now is the four named categories (wrong ending / wrong stem-irregular / wrong auxiliary-agreement / typo) per spec §8 | Denys Kubrakov |
| Open architectural decision: which tenses/topics the coach covers at launch | Open question | Resolve before `sdd:tasks`; default now is all unlocked tenses are eligible per AC-01/AC-06, authoring effort decides the launch subset, per spec §8 | Denys Kubrakov |
| Full-sentence false-negative rate post-launch has no automated detection | Medium | Target <5% of attempts flagged via the existing support/feedback channel within month 1 (spec §7 KPI); authored variant sets can be amended post-launch | Denys Kubrakov |
| No effort budget or deadline set for this feature | Low | Workshop spec-driven-development practice case, not a dated deliverable (§2 Organisational); track informally | Denys Kubrakov |
| `userProgress`/grading previously had no mistake-category column (flagged in `docs/architecture-map.md` §Constraints) | Low | Resolved by ADR-0001's new `coachWrongVariants` table — no longer an open gap | Denys Kubrakov |

**Accepted debt (acceptable in v1, plan to fix later):**
- No self-service content-authoring UI in v1 — authored content (exercises, accepted variants,
  mistake categories) is seeded manually via direct database edit or a migration/config file (spec
  §3 Non-goals); acceptable while content volume is small, may need an authoring UI in v2.

## 12. Glossary

<!-- 🎯 Why: ⭐ the DOMAIN GLOSSARY that ends arguments a year later («checkpoint — weekly or
     biweekly? quarter — calendar or fiscal?»).
     📋 Write: a term / meaning table. Business + technical terms mixed.
     📌 e.g. «Lesson | a unit inside a course made of blocks (text, video)». -->

| Term | Meaning |
|---|---|
| Level map (CONTEXT.md) | The existing screen/structure that sequences levels and exposes the per-tense unlock state progression already tracks. |
| Unlocked (CONTEXT.md) | A Player has reached the point in the level map where a tense's per-level intro has already been shown; the coach reuses this exact existing flag for access checks. |
| Grammar coach / coach | The new on-demand flow (separate from the per-level intro) that shows a rule explanation + practice exercises + mistake-category feedback for an already-unlocked tense. *(New term — not yet in CONTEXT.md; flagged for `glossary`.)* |
| Mistake category | A named reason a wrong answer was wrong — one of four starter categories (wrong ending / wrong stem-irregular / wrong auxiliary-agreement / typo) or the "other" fallback, author-tagged at content-authoring time, never computed at runtime. *(New term — flagged for `glossary`.)* |
| Accepted variant | An author-curated exact string a full-sentence or single-word answer is graded against; never shipped to the client (ADR-0002). *(New term — flagged for `glossary`.)* |
| Wrong variant | An author-tagged wrong-answer string mapped to a mistake category, used to classify (not just grade) a wrong answer. *(New term — flagged for `glossary`.)* |

<!-- "Grammar coach", "mistake category", "accepted/wrong variant" are new domain terms this SAD
     introduces that aren't yet in CONTEXT.md — recommend `/sdd:glossary grammar-tutor` to capture
     them canonically before they drift across api/tasks/implement. -->
