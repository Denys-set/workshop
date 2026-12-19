---
status: Draft
owner: "Denys Kubrakov"
updated_at: "2026-12-19"
---

# Data-model audit — grammar-tutor (2026-12-19)

## Scope

Greenfield cut: three new tables (`coach_exercises`, `coach_accepted_variants`,
`coach_wrong_variants`) per ADR-0001/ADR-0002. No existing table is altered — no expand/backfill/
contract sequence needed.

## Staged migrations

Staged under `docs/features/grammar-tutor/migrations/` — **not** in the live `drizzle/` tree.

| # | File | Statement |
|---|---|---|
| 01 | `01_create_coach_exercises.up.sql` / `.down.sql` | create `coach_exercises` + its two indexes |
| 02 | `02_create_coach_accepted_variants.up.sql` / `.down.sql` | create `coach_accepted_variants` + FK index |
| 03 | `03_create_coach_wrong_variants.up.sql` / `.down.sql` | create `coach_wrong_variants` + FK index |

**Promote-time convention hint:** the repo's migration tool is drizzle-kit, sequential numbered
files in `drizzle/` (`0000_wide_spectrum.sql`, `0001_outgoing_wong.sql` per
`drizzle/meta/_journal.json`) — next real number is **`0002`**, but `implement` must re-check
`drizzle/meta/_journal.json` at promotion time in case another feature promoted first. `implement`
should run `npm run db:generate` (or hand-place the staged SQL with the assigned number) rather than
reusing the `01`/`02`/`03` feature-local ordinals verbatim.

## Convention deviations (flagged, not silently imposed)

- **`IF NOT EXISTS` / idempotent DDL** added to every `CREATE TABLE` / `CREATE INDEX` — the repo's
  drizzle-kit-generated migrations (`drizzle/0000_wide_spectrum.sql`) do **not** use this form today.
  This is the skill's universal migration-safety mechanic (re-running a partially-applied migration
  must not error), not a repo-style change; `implement` can strip it at promotion if drizzle-kit's
  own generator output is preferred verbatim.
- No other deviation — PK strategy (integer `AUTOINCREMENT`), delete strategy (hard delete via
  `ON DELETE cascade`), column typing (`text` for all strings, no `VARCHAR(N)` sizing, no `CHECK`
  constraints), and the absence of audit columns on static authored-content tables all match the
  repo's existing `verbs` / `conjugations` / `game_levels` pattern exactly.

## Drift detection

N/A — `coach.ts` / the coach domain layer does not exist yet (feature not implemented); there is no
existing struct-vs-DDL mismatch to detect. Re-run drift detection once `implement` lands the domain
layer.

## Self-check (4 mandatory)

| Check | Result |
|---|---|
| Naming matches repo convention | ✅ plural snake_case tables (`coach_exercises`, …), snake_case columns, matching `game_levels` / `user_progress` |
| Down reversibility | ✅ every `CREATE TABLE` has a matching `DROP TABLE`; every `CREATE INDEX` has a matching `DROP INDEX` (reverse order in each `.down.sql`) |
| FK indexes | ✅ `verb_id` (`coach_exercises_verb_id_idx`), both `exercise_id` FKs (`coach_accepted_variants_exercise_id_idx`, `coach_wrong_variants_exercise_id_idx`) all indexed |
| Convention adherence | ✅ see deviations section above — only the `IF NOT EXISTS` safety addition, flagged not imposed |

All four checks pass.

## Open `<!-- TBD -->` items

- Real authored exercise/variant/category content is not seeded by this pass — blocked on the two
  spec §8 open questions (exact category labels beyond the four named starters; which
  tenses/topics ship at launch), both owned by Denys Kubrakov, due before `sdd:tasks`. See
  `data-model.md` "Open items".

## Next stage

`/sdd:api grammar-tutor` — the schema here (content-fetch columns vs. answer-key columns) drives
the OpenAPI response shapes; ADR-0002's endpoint split (content vs. grading) maps directly onto
which columns each endpoint's response is allowed to select from.
