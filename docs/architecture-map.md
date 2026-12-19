---
status: current
mode: current            # current (brownfield scan) | greenfield-bootstrap (target foundation)
updated_at: "2026-12-19"
reflects_commit: "02c5dcd"
# machine-readable keys — filled by survey from the explorer's findings; "" = unknown, NEVER guessed.
# implement's command-detection cascade reads test_cmd/lint_cmd right after the settings override.
language: "typescript 5.6.3"
build_cmd: "npm run build"
test_cmd: "npm run test"
lint_cmd: "npm run lint"
migration_tool: "drizzle-kit (npm run db:generate / npm run db:migrate)"
frontend: "next.js 14 app router + react 18 + tailwind css (hand-rolled ui kit)"
---

# Architecture map — Verbi

> The **current** architecture (what exists today), produced by `survey` and read by
> specify / design / data-model / implement. Refresh with `survey` when the repo drifts past
> `reflects_commit`. This is generated; a hand-maintained `docs/architecture.md`, if present, is
> authoritative and reconciled below — not replaced.

## Stack

- Language / runtime: TypeScript 5.6.3 (`tsconfig.json:3`), Node (Next.js 14.2.18, `package.json:28`)
- Frameworks: React 18.3.1 + React DOM 18.3.1 (`package.json:29-30`), TanStack Query 5.59.20 (`package.json:18`), Zustand 5.0.1 (`package.json:34`), Drizzle ORM 0.36.4 (`package.json:24`) over `better-sqlite3` 11.5.0 (`package.json:20`), argon2 0.41.1 + jose 5.9.6 for auth (`package.json:19,26`), Zod 3.23.8 + React Hook Form 7.53.2 for forms, Tailwind CSS 3.4.15 + Framer Motion 11.11.17, Web Speech API (browser-native TTS), date-fns 4.1.0, Vitest 2.1.5 for tests.
- Build / test / lint: `npm run build` (`next build`), `npm run test` (`vitest run`), `npm run test:watch` (`vitest`), `npm run lint` (`next lint`), `npm run db:generate` / `npm run db:migrate` / `npm run db:seed` (drizzle-kit + tsx scripts).

## C4 — system as it is

```mermaid
C4Container
    title Current containers — Verbi
    Person(player, "Player", "Logs in and plays conjugation drills")
    Container(webapp, "Next.js app", "Next.js 14 App Router + React", "Pages, API routes, server actions, game UI")
    Container(gamelib, "Game/domain logic", "TypeScript (src/lib)", "Conjugation engine, grading, scoring, SRS, achievements")
    ContainerDb(sqlite, "verbi.db", "SQLite via Drizzle ORM", "Users, verbs, conjugations, levels, progress, results, achievements")
    Rel(player, webapp, "HTTP, browser")
    Rel(webapp, gamelib, "direct function calls")
    Rel(gamelib, sqlite, "Drizzle queries (better-sqlite3)")
```

## Module inventory

| Module | Path | Layers | Wired at | Responsibility |
|---|---|---|---|---|
| App Router (pages + API) | `src/app/` | presentation + route handlers | `src/app/api/levels/[id]/session/route.ts:12` | Pages (grouped `(auth)` / `(main)`), API routes, server actions |
| Components | `src/components/` | presentation | `src/components/game/play-client.tsx` | Hand-rolled UI kit + feature components (game, map, auth, settings) |
| Lib — auth | `src/lib/auth/` | domain/app | `src/lib/auth/session.ts:14` | JWT session cookie, password hashing, current-user lookup |
| Lib — conjugation | `src/lib/conjugation/` | domain | `src/lib/conjugation/index.ts` | Pure rule engine for verb conjugation + irregular overrides |
| Lib — game | `src/lib/game/` | domain/app | `src/lib/game/persist.ts:17` | Question generation, grading, scoring, SRS, sampling, achievements, progression |
| DB | `src/db/` | infra | `src/db/index.ts:14` | Drizzle schema, singleton connection, migration runner, seed script |

## Conventions (cited — the rules a new feature must match)

- **Module wiring / registration:** path alias `@/*` → `./src/*` (`tsconfig.json:18`); routes/components import lib functions directly, no DI container.
- **Error handling:** Zod `safeParse` + `{ error: string }` return shape in server actions (`src/app/(auth)/actions.ts:12-16`); API routes return `NextResponse.json({ error }, { status })` (`src/app/api/levels/[id]/session/route.ts:17-18`); pure game functions return `null`/non-throwing results instead of exceptions (`src/lib/game/question.ts:85`); no try/catch — unhandled exceptions bubble to Next.js's default 500.
- **IDs:** SQLite `autoIncrement` primary keys everywhere (`src/db/schema.ts:12,28`); no UUIDs; achievement rows keyed by app-defined string `key`.
- **Persistence / DB access:** Drizzle ORM singleton `db` from `src/db/index.ts:14`, imported directly into `src/lib/*` modules — no repository/service layer; mutations via `db.insert(...).values(...).onConflictDoUpdate(...)` (`src/lib/game/persist.ts:45`).
- **Migrations:** drizzle-kit generates timestamped SQL files into `drizzle/` (e.g. `drizzle/0000_wide_spectrum.sql`), tracked in `drizzle/meta/_journal.json`; applied via `src/db/migrate.ts` (`npm run db:migrate`).
- **Tests:** Vitest, colocated `*.test.ts` next to source, pure-function focus with inline fixtures, no DB mocking (`src/lib/conjugation/rules.test.ts`, `src/lib/game/engine.test.ts`).
- **Inter-module communication:** direct function imports only — no events, no internal HTTP, no message bus (`src/app/api/levels/[id]/session/route.ts:5`).
- **UI / styling:** Tailwind utility classes + hand-rolled primitives in `src/components/ui.tsx`, merged via `cn()` (clsx + tailwind-merge) (`src/lib/utils.ts`) — detail in §Frontend / UI foundation below.

## Datastores

| Store | Engine | Accessed via | Notes |
|---|---|---|---|
| `verbi.db` | SQLite (`better-sqlite3`) | Drizzle ORM singleton (`src/db/index.ts:14`) | WAL journal mode, foreign keys ON (`src/db/index.ts:17-18`); tables: `users`, `verbs`, `conjugations`, `gameLevels`, `userProgress`, `levelResults`, `achievements` (`src/db/schema.ts`) |

## Frontend / UI foundation

- **Component library / design system:** hand-rolled UI kit, no 3rd-party component library — `src/components/ui.tsx`
- **Design tokens:** custom Tailwind palette (`verde` #1a8754, `rosso` #d7342b, `bianco` #f7f7f5, `ink` #1b1b2b), `font-sans` CSS var, `shake` keyframe animation — `tailwind.config.ts:11-30`
- **Styling approach:** Tailwind utility classes exclusively (no CSS modules/styled-components), merged with `cn()` (clsx + tailwind-merge) — `src/lib/utils.ts`
- **Shared primitives:** `Button` (4 variants), `Input`, `Card`, `Label`, `Progress`, `Badge` — `src/components/ui.tsx:4-95`
- **State / data-fetching:** Zustand for client run state (`src/lib/game/store.ts`), TanStack Query for server sync (`src/components/game/play-client.tsx`)
- **Closest UI precedent:** a new full page composing the kit looks like `src/app/profile/page.tsx` (server component, `AppHeader` + `Card` + `Progress` + `AchievementsGrid`); a new interactive client screen looks like `src/components/game/play-client.tsx` + `src/components/game/question-card.tsx` (Zustand + TanStack Query + Framer Motion)

## Where things live / closest precedents

- A new gameplay feature with DB mutations → `src/app/api/.../route.ts` + `src/lib/game/`, modelled on level completion (`src/app/api/levels/[id]/complete/route.ts:20` + `src/lib/game/persist.ts:17`).
- A new linguistics/grammar feature → `src/lib/conjugation/` or `src/lib/game/grammar.ts`, modelled on the conjugation rule engine (`src/lib/conjugation/rules.ts` + `src/lib/conjugation/rules.test.ts`).
- A new authenticated page → `src/app/(main)/<feature>/page.tsx` (server component via `requireUser()`), modelled on `src/app/profile/page.tsx`.
- A new screen / UI component → composed from `src/components/ui.tsx` primitives + Tailwind tokens (§Frontend), modelled on `src/app/profile/page.tsx` (static) or `src/components/game/play-client.tsx` (interactive).

## Constraints & known tech-debt

- No repository/service layer — all DB access is direct Drizzle calls from `src/lib/*`; a new feature should follow this convention rather than introducing a new abstraction layer.
- No internal API boundary or event system — anything cross-cutting (e.g. a new mistake-category dimension per `docs/idea-brief.md`) must be threaded through existing schema + direct calls, not a new service.
- Grading/content is static and author-curated by product decision (`docs/idea-brief.md` §5) — no dynamic/LLM-generated content path exists yet; any feature needing generated content is explicitly out of scope per that brief.
- `userProgress` / grading today has no mistake-category column (`src/db/schema.ts`) — flagged as a risk in `docs/idea-brief.md` §6 for the planned grammar-tutor feature.

## Reconciliation with the authored architecture doc

No authored `docs/architecture.md` / `ARCHITECTURE.md` / root `CLAUDE.md` found; this map is the current reference. `README.md` provided the initial stack summary, confirmed and expanded here with file:line citations.
