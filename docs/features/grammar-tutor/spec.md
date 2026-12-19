---
status: Draft
owner: "Denys Kubrakov"
reviewers: ["Tech Lead", "Security Lead"]
updated_at: "2026-12-19"
feature_size: "M"
---

# Spec — grammar-tutor

> **Glossary:** [CONTEXT](../../../CONTEXT.md)
> **Reference module / docs / channels used:** `docs/idea-brief.md`, `docs/architecture-map.md`, `src/lib/game/grammar.ts`, `src/lib/game/question.ts`, `src/lib/game/answer.ts`, `src/db/schema.ts`, `src/app/api/review/session/route.ts` (read during interview + specify prep). Competitive research: Duolingo / Babbel / Busuu mistake-feedback comparison (sdd:researcher, 2026-12-19).

## 1. Context

Verbi-game currently teaches Italian verb conjugation through single-word drills: a short rule
briefing before each level, then practice questions graded as one conjugated form against one
expected string, with a mistake-review deck that lets a Player replay what they got wrong. None of
this explains *why* an answer was wrong, and none of it tests a full sentence. Players (the
existing, already-progressing user base — see glossary) have asked for grammar help that goes
deeper than the per-level intro and the raw error replay.

This matters now because of direct Player feedback asking for more than conjugation drills, and
because this feature is the workshop's spec-driven-development practice case.

The committed approach is a new "grammar coach" flow, separate from the existing per-level intro
screen, that reuses `grammar.ts` as the single source of truth for rule explanations and adds
authored exercises (including full sentences) plus mistake-category feedback on top of it — all
static content, no generated text. The coach checks the exact same per-tense unlock state the
level map already tracks today — no new unlock concept or data is introduced; AC-01/AC-06 gate on
that existing flag. A competitive scan (Duolingo, Babbel, Busuu) found that none of
the major language-learning products deliver immediate, per-exercise, deterministic mistake-category
feedback tied to a specific rule today: Duolingo's deeper explanation layer depends on live AI
generation and sometimes mislabels grammar mistakes as typos; Babbel's rule explainer and exercise
feedback are disconnected flows; Busuu's "Mistake Repair" is the closest analog but surfaces as a
delayed, lesson-level aggregate rather than immediate per-exercise feedback. The static,
scoped-category approach targets exactly that gap without taking on an LLM dependency.

Decision override: none — no critic findings have required a revert or amendment yet.

## 2. Goals

- Players can get an explanation of a specific Italian grammar rule/tense on demand, outside the
  per-level flow, without it contradicting the existing per-level grammar intro.
- Players practicing in the new flow receive a specific, named reason their answer was wrong (one
  of a defined starter set of mistake categories), not just the correct answer restated.
- Players can practice full-sentence exercises in addition to single conjugated forms, without the
  grading rejecting a legitimately correct sentence variant.

## 3. Non-goals

- Dynamic/LLM-generated explanations or exercises are out of scope — content is static and authored
  so the feature stays offline-friendly and predictable (owner decision, idea-brief.md §5).
- Free-form/open-ended AI chat is out of scope — the coach only presents authored rule content,
  exercises and category feedback, not an open conversation.
- Voice input or pronunciation grading is out of scope — exercises are typed/selected answers, same
  input model as the rest of the game.
- An exhaustive taxonomy covering every conceivable mistake type is out of scope for this feature —
  v1 ships a narrow starter set of mistake categories (wrong ending / wrong stem-irregular / wrong
  auxiliary-agreement / typo) because no mistake-classification data exists in the system today
  (grading is currently pure string equality), and committing to "all possible mistakes" up front
  would make the authoring/classification work unbounded. A fifth "other" label exists as a
  fallback for answers that don't cleanly match any starter category (AC-05) — it satisfies the
  "always classified" invariant but does not count toward the §7 classified-explanation-coverage
  KPI, which tracks only the four specific starter categories.
- Fuzzy / edit-distance grading for full-sentence answers is out of scope — answers are graded
  against an author-curated list of accepted exact variants (idea-brief.md §5), not approximate
  matching, to avoid introducing a new grading path that would weaken the game's existing
  server-authoritative exact-match model.
- A self-service content-authoring surface (e.g. a UI for editing exercises, accepted variants, or mistake categories) is out of scope for v1 — authored content is seeded manually before launch via direct database edit or configuration file, not via a Player or Coach interface.

## 4. User stories

### US-01: Review a rule anytime

**As a** Player
**I want** to review a grammar rule/tense I've already unlocked
**So that** I can revisit it without replaying a level

### US-02: Practice a single-word exercise

**As a** Player
**I want** to answer a single-word conjugation exercise in the coach
**So that** I can test my understanding of the rule

### US-03: Practice a full-sentence exercise

**As a** Player
**I want** to answer a full-sentence exercise in the coach
**So that** I can practice the rule in context, not just an isolated form

### US-04: Understand a specific mistake

**As a** Player
**I want** to see which category of mistake I made when I'm wrong
**So that** I know what specifically to fix, not just the right answer

### US-05: Coach respects unlock progression

**As a** Player
**I want** the coach to only show rules/tenses I've already unlocked in the level map
**So that** I don't see spoilers for content I haven't reached — a locked tense's name and unlock
level may still appear in the coach's tense list (matching how the existing level map already
shows locked levels), but its rule explanation and exercises stay inaccessible until unlocked

## 5. Acceptance criteria

### AC-01 (US-01) — happy path

**Given** a Player has unlocked a tense in the level map
**When** they open the grammar coach for that tense
**Then** the system shows the rule explanation sourced from the same content as the per-level intro
— if the tense is unlocked but has no authored exercises yet, the coach still shows the rule
explanation, with practice marked as not yet available, rather than hiding the tense or erroring

### AC-02 (US-02) — happy path

**Given** a Player is in the grammar coach for a tense
**When** they submit a correct single-word conjugation answer
**Then** the system confirms it is correct and advances to the next exercise — grading (single-word and full-sentence alike) stays server-authoritative, the same model the rest of the game already uses, so the accepted-answer lists never ship to the client

### AC-03 (US-03) — happy path

**Given** a Player is doing a full-sentence exercise in the coach
**When** they submit an answer matching one of the authored accepted variants for that sentence
**Then** the system confirms it is correct

### AC-04 (US-04) — error

**Given** a Player submits a wrong answer in the coach
**When** the system checks it
**Then** the system marks it wrong and names which starter mistake category applies, in plain language — when an answer could match more than one category, the system picks exactly one using this precedence: wrong auxiliary-agreement > wrong stem-irregular > wrong ending > typo, so a genuine grammar mistake is never mislabeled as a typo. Mistake categories are determined from author-tagged wrong-answer variants fixed at content-authoring time (the same authoring model as the accepted-variant lists for full-sentence exercises), not a runtime diff or edit-distance comparison — this is also how "typo" is detected without reintroducing the edit-distance grading §3 excludes. After marking an answer wrong and naming its category, the system reveals the correct answer and advances to the next exercise — the Player does not retry the same exercise.

### AC-04b (US-04) — edge case

**Given** a Player submits a wrong answer to a full-sentence exercise
**When** the system classifies the mistake
**Then** it applies the starter mistake categories only to the sentence's conjugated verb form — if the mismatch is elsewhere in the sentence (not the conjugated verb), the answer is marked wrong with the "other" fallback category rather than a starter category. For a compound tense, "the sentence's conjugated verb form" means the auxiliary and past participle together as one target — an error in either (auxiliary choice or participle agreement/ending) is classified via AC-04's starter categories, not treated as a non-verb mismatch. When both the conjugated verb and another word in the sentence are wrong, AC-04's starter-category precedence still applies to the verb error — the system does not downgrade to "other" because of the additional non-verb mismatch.

### AC-05 (US-04) — domain invariant

**Given** a Player's wrong answer does not cleanly map to any starter mistake category
**When** the system explains the mistake
**Then** the system labels it with a general "other" category rather than a bare "incorrect" — every wrong answer in the coach always gets a category label, either one of the four starter categories or "other"

### AC-06 (US-05) — authorization

**Given** a Player has not unlocked a tense in the level map
**When** they attempt to open the grammar coach for that tense
**Then** the system blocks access and tells the Player which level unlocks it — the unlock check is
enforced server-side on every request that fetches coach content or grades an exercise for that
tense, not only on opening the screen, consistent with AC-02's server-authoritative grading

### AC-07 (US-01) — cross-context

**Given** the per-level grammar intro content for a tense is corrected
**When** a Player later opens the coach for that same tense
**Then** it reflects the same corrected content — both the coach and the per-level intro render the rule explanation from the exact same keyed entries in grammar.ts (no duplication, no separate content copies that could diverge)

## 6. Non-functional requirements

| Aspect | Target | Measurement |
|---|---|---|
| Latency p95 opening the coach screen | ≤ 200ms | client perf timing |
| Latency p95 grading an exercise answer (submit-to-confirmation, including the server round-trip since grading is server-authoritative) | ≤ 100ms | client perf timing, single-session interactive use — no concurrent-load target is set, matching §6.1's no-new-rate-limit |
| Availability | no new backend dependency — matches existing app availability | N/A, static content |
| Accuracy at launch (pre-ship QA gate) | 0 known false negatives across the authored accepted-variant sets that ship with v1 | manual QA pass over every authored sentence exercise before ship |

## 6.1 Security / privacy

- **Data classification:** internal — practice content and mistake stats tied to an existing Player account, not public and not regulated.
- **Personal data touched:** none new — the feature reuses existing Player progress/account data; no new PII fields.
- **AuthZ/AuthN impact:** reuses the existing level-unlock check already enforced by the level map; no new permission model is introduced.
- **Answer-key confidentiality:** grading (single-word and full-sentence) runs server-authoritative, matching the rest of the game — accepted-answer lists and mistake-category rules are never shipped to the client, so a Player cannot read them via devtools.
- **Abuse cases:**
  - cross-tenant unlock bypass: denied by the same per-Player unlock check used elsewhere — no cross-account leak possible since unlock state is already scoped per account.
  - data-leak: no new sensitive fields are introduced, so no new leak surface.
  - spam/abuse of exercise submission: no new rate limit is introduced by this feature; this matches the existing risk profile of exercise submission elsewhere in the app, which also has none today.
- **Security review:** N/A — no new PII and no new authorization boundary.

## 7. Metrics / KPIs

- **Coach adoption** — baseline: 0, target: ≥20% of active Players (a Player who has logged in at least once in the trailing 30 days) open the grammar coach at least once within 30 days of launch.
- **Classified-explanation coverage** — baseline: 0, target: ≥80% of wrong answers in the coach receive a specific (non-fallback) category explanation, measured within the first week of post-launch data.
- **Full-sentence false-negative rate (post-launch)** — baseline: 0, target: <5% of full-sentence attempts across all players that are flagged as wrongly-rejected via the support/feedback channel within the first month of launch (this captures edge cases the authored variant sets at v1 didn't anticipate; it complements §6's pre-launch accuracy gate which covers only the authored scope). Measured via verbi-game's existing player-support/feedback channel — no new in-coach reporting affordance is built for v1.

## 8. Open questions

- [x] Exact v1 list and labels for mistake categories beyond the starter set (wrong ending / wrong stem-irregular / wrong auxiliary-agreement / typo)? **Resolved (2026-12-19):** the four named categories are final for v1 — `wrong_ending` / `wrong_stem_irregular` / `wrong_auxiliary_agreement` / `typo`, plus the `other` fallback (AC-05). — owner: Denys Kubrakov
- [x] Which grammar topics/tenses the coach covers at launch — all nine tenses the game already teaches, or a subset? **Resolved (2026-12-19):** all 8 tenses in the game's fixed `Tense` enum (`presente`, `imperfetto`, `passato_remoto`, `futuro_semplice`, `passato_prossimo`, `condizionale_presente`, `congiuntivo_presente`, `congiuntivo_imperfetto`) are in scope for v1 content authoring — all unlocked tenses are eligible per AC-01/AC-06. — owner: Denys Kubrakov
- [ ] (deferred from review 2026-12-19) `coach_wrong_variants.category` is cast to `MistakeCategory` with no app-layer or DB validation (`src/lib/game/coach.ts:215`) — a mis-seeded category value silently degrades to the "other" fallback instead of failing loudly. Add a membership/`z.enum` guard in `coach-repo.ts`'s wrong-variant query before v2 content authoring grows beyond the hand-reviewed v1 set. — owner: Denys Kubrakov, due: before v2 content authoring
- [ ] (deferred from review 2026-12-19) `src/lib/game/coach-content-dataset.ts:177-179`'s `passato_prossimo` "è andato" wrong-variant is tagged `wrong_auxiliary_agreement` but the mistake is actually participle agreement (the auxiliary is correct) — the label shown to the Player is misleading for this specific seeded variant. Review and correct the authored label as part of the §6 pre-ship manual QA sweep. — owner: Denys Kubrakov, due: before ship
