---
status: Draft
owner: "Denys Kubrakov"
updated_at: "2026-12-19"
---

# API sync report — grammar-tutor (2026-12-19)

## Interface kind

`sad.md` frontmatter `target_surfaces: [backend-service, web-frontend]` → HTTP/REST
(`contracts/openapi.yaml`). No async flows in `sad.md` §6 → no `events.md`.

## Inputs read

- `data-model.md` — present; all three entities read (`coach_exercises`, `coach_accepted_variants`,
  `coach_wrong_variants`).
- `sad.md` §6 — present; both flows read, including the "tense no longer unlocked" branch added to
  Flow 2 during `sequences`.
- `spec.md` §4/§5 — present; all 5 user stories + all 9 ACs (AC-01..AC-07, AC-04b) read.
- `docs/architecture-map.md` + `src/lib/auth/session.ts` — read for the real auth mechanism (httpOnly
  JWT session cookie, not a bearer header) and the repo's `{ error: string }` route response shape.

## Field-origins table

| Path | Origin | Confidence |
|---|---|---|
| `CoachContent.tense` | `data-model.md` `coach_exercises.tense` (path param echoed) | High |
| `CoachContent.grammar` | existing `src/lib/game/grammar.ts` `GrammarContent` — not a data-model entity, reused per AC-07 | High |
| `CoachContent.practiceAvailable` | AC-01 edge case ("no authored exercises yet" → show rule, mark practice unavailable) — derived boolean, not a stored column | High |
| `CoachContent.nextExercise` | `coach_exercises` (id/type/person/prompt), picked via `(tense, order)` index | High |
| `CoachExercisePrompt.exerciseId` | `coach_exercises.id` | High |
| `CoachExercisePrompt.type` | `coach_exercises.type` | High |
| `CoachExercisePrompt.person` | `coach_exercises.person` | High |
| `CoachExercisePrompt.prompt` | `coach_exercises.prompt` | High |
| `CoachAnswerSubmit.exerciseId` | `coach_exercises.id` | High |
| `CoachAnswerSubmit.answer` | spec AC-02/AC-03 ("submits an answer") — no stored column, request-only | High |
| `CoachAnswerResult.correct` | computed by grading (AC-02/AC-04), not a stored column | High |
| `CoachAnswerResult.category` | `coach_wrong_variants.category` value domain + the literal `"other"` fallback (AC-05) — the category itself is picked by app-layer precedence (AC-04), not a column read verbatim | High |
| `CoachAnswerResult.revealedAnswer` | `coach_accepted_variants.variant` (AC-04 "reveals the correct answer") | Medium — data-model doesn't mark which accepted variant is "the" canonical one when several exist; flagged below |
| `CoachAnswerResult.nextExercise` | same as `CoachContent.nextExercise` | High |
| `Tense` enum | existing `src/lib/conjugation/types.ts` `Tense` — not a data-model entity | High |
| `Person` enum | existing `src/lib/conjugation/types.ts` `Person`/`PERSONS` — not a data-model entity | High |
| `MistakeCategory` enum | `coach_wrong_variants.category` value domain (4 starters) + AC-05's `other` literal | High |
| `Error.code` | this skill's neutral `module.error_name` convention (`coach.*`) — new to this repo, no prior error-code registry exists | N/A (convention, not a data origin) |

**Medium-confidence flag:** `revealedAnswer` assumes one canonical accepted variant is shown when an
exercise has several authored accepted variants (e.g. "ho parlato" and "io ho parlato"). The schema
doesn't disambiguate which row is canonical. **Resolution:** Save-as-OQ, owner `data-model` — add a
`is_canonical` boolean (or rely on row insertion order) to `coach_accepted_variants` before
`implement` needs to pick one deterministically. Recorded as an open item below, not silently
resolved here.

## Drift check — forward (contract derived correctly)

| Check | Result |
|---|---|
| endpoint ↔ model | ✅ both endpoints' fields trace to `coach_exercises` / `coach_accepted_variants` / `coach_wrong_variants`, or an existing non-DB module (`grammar.ts`, `conjugation/types.ts`), each noted above |
| error-code ↔ repo | ⚠️ no prior error-code registry exists in this repo (routes return `{ error: string }`, not `{code,message,details}`) — `coach.*` codes are new; flagged as a convention addition for `implement`, not a mismatch against an existing registry |
| validation ↔ constraint | ✅ `CoachAnswerSubmit.answer` `minLength: 1` matches the repo's Zod `safeParse` pattern (reject empty/missing, no silent coercion) |
| OpenAPI ↔ sequence | ✅ every `sad.md` §6 `alt`/`else` branch has a matching response — Flow 1: unlocked (200) / not-unlocked (403); Flow 2: not-unlocked (403) / correct, wrong-variant, other-fallback (all 200, one schema, three `examples`) |

## Drift check — back-feed (coverage cross-check)

| spec.md §5 AC | Endpoint / response |
|---|---|
| AC-01 (happy + no-exercises edge case) | `GET /api/coach/{tense}` 200, `practiceAvailable` |
| AC-02 (correct single-word) | `POST .../answer` 200 `correct: true` |
| AC-03 (correct full-sentence) | `POST .../answer` 200 `correct: true` (same schema, no type-specific branch needed) |
| AC-04 (wrong + category + reveal + advance) | `POST .../answer` 200 `correct: false`, `category`, `revealedAnswer`, `nextExercise` |
| AC-04b (verb-only classification nuance) | same response shape — classification logic, not a new field/branch (per `sad.md` §6 coverage note) |
| AC-05 ("other" fallback) | `POST .../answer` 200 `category: other` |
| AC-06 (unlock enforced on every request) | `GET` 403 + `POST .../answer` 403 (both `coach.tense_locked`) |
| AC-07 (content consistency) | non-runtime; `CoachContent.grammar` reuses `grammar.ts` directly — no separate endpoint needed |

Every operation maps to a §4 user story (US-01/US-05 → `GET`; US-02/US-03/US-04 → `POST .../answer`).
Every `sad.md` §6 `alt`-branch has a response. **No sequence gap found** beyond the `revealedAnswer`
canonical-variant ambiguity already flagged above (that one is a data-model gap, not a sequence gap).

## Conventions flagged (not silently imposed)

- **Error envelope.** This repo's existing routes return `{ error: string }` (`docs/architecture-map.md`
  §Conventions, confirmed in `src/app/api/levels/[id]/session/route.ts`). This contract uses the
  skill's mandated `{code, message, details?}` envelope instead — `implement` introduces this as the
  first feature using the richer envelope; no existing route needs to change.
- **Auth scheme.** Session is an httpOnly JWT cookie (`src/lib/auth/session.ts`), not a bearer header
  — `SessionCookie` (`apiKey`/`cookie`) replaces the skill's `BearerAuth` default to match the real
  mechanism.
- **IDs.** `integer`, not `uuid` — matches the repo's `autoIncrement` PK convention (`data-model.md`),
  not the template's UUID placeholder.
- **No pagination.** Neither endpoint returns a list — the cursor-page wrapper the skill defaults to
  doesn't apply here.

## Open items (owner + due)

- [ ] `revealedAnswer` canonical-variant ambiguity when an exercise has >1 accepted variant —
  owner: `data-model`, due: before `implement` touches the grading path.
- [ ] (carried from `data-model.md`) exact v1 mistake-category labels + launch tense/topic coverage
  — owner: Denys Kubrakov, due: before `sdd:tasks`.

## Self-check result

4/4 forward checks ✅ (one flagged as a convention addition, not a failure); back-feed coverage
complete (0 uncovered ACs, 1 data-model-owned OQ). `spectral` is not installed in this environment —
lint command for later: `npx spectral lint docs/features/grammar-tutor/contracts/openapi.yaml`
(recommend adding to `npm run lint` once installed).

## Next stage

`/sdd:screens grammar-tutor` — `target_surfaces` includes `web-frontend`, so screens are not
skippable; `CoachContent`/`CoachAnswerResult`'s states (locked / no-exercises-yet / correct / wrong+category)
are exactly the screen states `screens` needs to enumerate.
