<!-- Template for `plan-tests`. -->
<!-- M+: write to docs/features/<slug>/test-plan.md (this whole file). -->

---
status: Draft
owner: "Denys Kubrakov"
reviewers: ["Denys Kubrakov", "Tech Lead"]
updated_at: "2026-12-19"
feature_size: "M"
---

# Test plan — grammar-tutor

Grammar coach lets a Player review an already-unlocked rule/tense, practice single-word and
full-sentence exercises, and get a named mistake-category explanation when wrong — all from
static, authored content (no dynamic/LLM text), server-authoritative grading, unlock-gated per
the existing level map.

## Levels

| Level | Scope | Strategy (generic — no tool names) |
|---|---|---|
| Unit | Pure logic: content lookup, grading (exact-variant match), mistake-category precedence/classification, "other" fallback, same-source content identity — no I/O. | In-memory, no external dependency. |
| Integration | The unlock-check re-run on both the open-coach and submit-answer paths, against the tables the feature owns (`coach_exercises` / `coach_accepted_variants` / `coach_wrong_variants`). | An ephemeral real dependency — a throwaway instance of the repo's SQLite datastore spun up per suite. |
| Contract | <!-- N/A: reviewed and declined — webapp + API are deployed from one codebase per sad.md §7, no independently-evolved boundary to contract-test. --> | N/A |
| E2E | <!-- N/A: reviewed per-AC and declined in favor of unit (+ integration for AC-06) — see Socratic walk note below. --> | N/A |
| Load | NFR validation — the two numeric §6 latency NFRs. | The load tool already in your repo, or e.g. k6 or Locust. |
| Component *(UI surface only)* | <!-- N/A: reviewed and declined — target_surfaces declares web-frontend, but per-AC review chose unit/integration over a rendering-layer test. --> | N/A |
| Visual-regression *(web UI only)* | <!-- N/A: no visual-diff requirement identified for this feature's static-content screens. --> | N/A |
| E2E-through-UI *(UI surface only)* | <!-- N/A: reviewed per-AC and declined — see Socratic walk note below. --> | N/A |

## AC coverage

| AC (spec.md §5) | Test name (intent-based) | Level | Expected outcome |
|---|---|---|---|
| AC-01 — happy path | unlocked tense with authored exercises resolves rule + first prompt | Unit | rule explanation + first exercise prompt returned together |
| AC-01 — edge case | unlocked tense with zero authored exercises resolves rule only | Unit | rule explanation returned, practice marked not yet available — no error, no hidden tense |
| AC-02 — happy path | single-word answer matching an accepted variant is confirmed correct | Unit | marked correct, next exercise selected by `order` |
| AC-03 — happy path | full-sentence answer matching an authored accepted variant is confirmed correct | Unit | marked correct; a one-word-off near-miss is NOT accepted (confirms no fuzzy matching, §3) |
| AC-04 — error, single match | wrong answer matching exactly one starter category is labeled with that category | Unit | marked wrong, named category, correct answer revealed, advances (no retry) |
| AC-04 — error, precedence | wrong answer matching two+ starter categories picks the highest-precedence one | Unit | category = wrong-auxiliary-agreement > wrong-stem-irregular > wrong-ending > typo, never the lower one |
| AC-04b — edge case, verb-only wrong | full-sentence wrong answer where only the conjugated verb form is wrong | Unit | classified via AC-04's starter categories, not "other" |
| AC-04b — edge case, non-verb wrong | full-sentence wrong answer where the verb is correct but another word is wrong | Unit | marked wrong with the "other" fallback category |
| AC-04b — edge case, both wrong | full-sentence wrong answer where both the verb and another word are wrong | Unit | verb error still classified via AC-04's starter categories — not downgraded to "other" |
| AC-04b — edge case, compound tense | compound-tense wrong answer where either the auxiliary or the participle is wrong | Unit | classified via AC-04's starter categories (auxiliary+participle treated as one target), not "other" |
| AC-05 — domain invariant | wrong answer matching no authored wrong-variant row still gets a label | Unit | labeled "other", never a bare "incorrect"/null/undefined |
| AC-06 — authorization, open path | request to open the coach for a not-yet-unlocked tense | Integration | access blocked, response names which level unlocks it, no rule/exercise content returned |
| AC-06 — authorization, submit path | request to grade an answer for a tense that is no longer unlocked (re-checked independently of the open path) | Integration | access blocked, same unlock-level hint, grading does not run |
| AC-07 — cross-context | coach's rule lookup and the existing per-level intro's rule lookup, called with the same tense key | Unit | both resolve to the same `grammar.ts` keyed entry/content — no divergent copy |

## Edge cases / error paths

- Invalid/unknown tense identifier in the open-coach or grade-answer request → expected: blocked, same unlock-level-hint-shaped response as AC-06 (not a 500/crash) — covered by the AC-06 integration rows above with an unknown-tense fixture.
- Empty/malformed submitted answer string → expected: treated as a wrong answer and classified through the normal AC-04/AC-05 pipeline (most likely "other", since it matches no authored variant) — covered as an additional case on the AC-05 unit test, not a separate code path.
- All authored exercises for a tense exhausted mid-session → expected: coach keeps showing the rule explanation only, same shape as AC-01's no-exercises-yet edge case — covered by the AC-01 edge-case unit row (exhausted and never-authored converge on the same "rule only" result).
- Tense becomes locked mid-session (was unlocked at open, un-unlocked before the next submit) → expected: the submit-path re-check (AC-06) blocks it identically to a tense that was never unlocked — covered by the AC-06 submit-path integration row with a fixture that unlocks-then-locks between open and submit.
- Datastore unavailable → <!-- N/A: spec/sad define no fallback behaviour for this (no new backend dependency is introduced, §6.1; existing app availability applies) — not invented here. -->

## Test data

- Seed strategy: inline object literals colocated with the test file, matching this repo's existing convention (`src/lib/conjugation/rules.test.ts`, `src/lib/game/engine.test.ts`) and data-model.md's "Test fixtures" note — `coach_exercises` / `coach_accepted_variants` / `coach_wrong_variants` row literals per test, no new factory module.
- Integration dependency: an ephemeral real dependency — a throwaway instance of the repo's actual SQLite datastore, created fresh for the integration suite, NOT a mocked store.
- Cleanup boundary: per-test — each integration test seeds its own `coach_exercises`/variant rows and unlock-state row, and the throwaway database file/connection is discarded after the test so runs stay independent and non-flaky.

## NFR validation (load)

- NFR: latency p95 opening the coach screen ≤ 200ms → scenario: single simulated Player session (spec §6 states no concurrent-load target is set for this feature), 100 sequential open-coach requests for an unlocked tense over the run, assert p95 response time ≤ 200ms.
- NFR: latency p95 grading an exercise answer ≤ 100ms (server round-trip included) → scenario: single simulated Player session, 100 sequential submit-answer requests over the run, assert p95 response time ≤ 100ms.
- NFR: Availability → <!-- N/A: no numeric target; feature introduces no new backend dependency, matches existing app availability. -->
- NFR: Accuracy (0 known false negatives across authored accepted-variant sets) → <!-- N/A for load: this is a pre-ship manual QA gate over authored content (§6), not a load/throughput scenario; it is exercised functionally by the AC-03 unit test's near-miss case, at the scale of "every authored sentence exercise", not simulated load. -->

## CI placement

- On every PR: all Unit tests (AC-01 through AC-07, including the edge-case and precedence rows) — they're in-memory and fast.
- On every PR: the Integration tests (AC-06 open-path and submit-path) — the throwaway SQLite dependency is lightweight enough to run on every PR, not just on a schedule.
- On schedule / pre-release: the two Load scenarios (opening-screen and grading-answer p95 latency).
