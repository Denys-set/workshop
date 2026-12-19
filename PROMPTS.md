# 🇮🇹 Verbi — Prompts (Context · Model · Prompt)

> Step-by-step prompts to build **Verbi**, a browser game for learning **Italian verb
> conjugation**. The player creates an account with a **password**, plays through a map of
> **levels that get progressively harder** (regular → irregular → new tenses → mixed boss
> rounds), and everything is **fully interactive with no page reloads**. Progress is saved
> server-side so the player can leave and **continue later** with their password.
>
> This file is organized **task by task**, Setup → Task 8, then run + PR. Each step follows the
> course's **Context → Model → Prompt** framework. Setup comes first; documentation last so
> every reference is accurate.
>
> **Stack chosen:** Next.js (App Router) + TypeScript · Tailwind CSS + shadcn/ui ·
> Framer Motion (game feel) · Zustand (client game state) · TanStack Query (server sync) ·
> SQLite via `better-sqlite3` + Drizzle ORM · password auth (argon2 hash + httpOnly session
> cookie) · React Hook Form + Zod · Web Speech API (Italian text-to-speech) ·
> canvas-confetti · date-fns. A **spaced-repetition + adaptive-difficulty engine** drives
> which verb/tense the player sees next.
>
> **Author:** Denys Kubrakov <dkbeetroot@gmail.com>

---

## 🧭 Design decisions (read first)

**Everything lives inside `verbi-game/` — self-contained.** UI, API (route handlers + Server
Actions), Drizzle schema/migrations, the SQLite `verbi.db` file, the verb dataset, and docs all
sit under `verbi-game/`.

**Single process, no separate backend.** Next.js serves the UI *and* the data layer. Shared
TypeScript types end-to-end, no CORS, run everything with `npm run dev`.

**Password accounts, not email/OAuth.** The player picks a `username` + `password`. The password
is **hashed with argon2** (never stored in plaintext) and a signed **httpOnly session cookie**
keeps them logged in. "Continue your game" = log back in with the same credentials; all progress
is keyed to the user row. This is deliberately lightweight — no email, no verification — because
the goal is a *game save*, not an identity system.

**No page reloads — ever.** The whole play loop is client-side React. Answering a question,
advancing to the next item, losing a heart, finishing a level, unlocking the next node — all
happen via state + animated transitions. The server is only hit to **load a level** and to
**persist progress** (debounced / on key events), via TanStack Query mutations.

**Difficulty is adaptive, not just a fixed curve.** Levels define a *baseline* (which tenses,
which verb groups). On top of that, a **spaced-repetition engine (SM-2 lite)** tracks per-item
mastery and resurfaces weak verbs sooner, while an **adaptive sampler** biases new questions
toward the player's current edge — enough challenge to grow, not enough to crush. This is what
makes it actually *teach*, not just quiz.

**The conjugation data is correct-by-construction.** Regular `-are/-ere/-ire` forms are produced
by a small **rule engine**; irregular verbs (essere, avere, andare, fare, …) are stored
explicitly in a dataset and always override the rules. Every answer is checked against this
single source of truth. Accents are normalized on input (so `parlò` ≈ `parlo'` typed without the
accent is *accepted but gently corrected*), which keeps the game playable on any keyboard while
still teaching correct orthography.

**Data model (starting point):**

| Table | Columns |
|-------|---------|
| `users` | `id`, `username` (unique), `password_hash`, `xp`, `level`, `hearts`, `streak_count`, `last_played_at`, `settings` (JSON), `created_at` |
| `verbs` | `id`, `infinitive`, `english`, `group` (`-are`\|`-ere`\|`-ire`), `is_irregular`, `is_reflexive`, `frequency_rank` |
| `conjugations` | `id`, `verb_id` (FK), `mood`, `tense`, `person` (`1s`…`3p`), `form` — only stored for irregulars; regulars come from the rule engine |
| `game_levels` | `id`, `order`, `title`, `mood`, `tense`, `verb_group`, `mode`, `required_xp`, `description` |
| `user_progress` | `id`, `user_id` (FK), `verb_id`, `tense`, `person`, `mastery` (0–5), `ease`, `interval_days`, `next_review_at`, `correct_count`, `wrong_count` — the SRS state |
| `level_results` | `id`, `user_id`, `level_id`, `score`, `accuracy`, `max_combo`, `stars` (0–3), `finished_at` |
| `achievements` | `id`, `user_id`, `key`, `unlocked_at` |

**Game feel = retention.** XP, a daily **streak**, **hearts** (lives) per run, a **combo
multiplier**, **3-star** level scoring, confetti on wins, Italian **text-to-speech** so the
player hears every form, and a **mistake-review deck** — these aren't decoration, they're the
dopamine loop that keeps someone coming back daily, which is the single biggest predictor of
language-learning success.

All paths below are relative to `verbi-game/`.

```mermaid
flowchart LR
  S["Setup · scaffold + deps"] --> T1["Task 1 · DB schema + verb data + rule engine"]
  T1 --> T2["Task 2 · Password auth + sessions (save/continue)"]
  T2 --> T3["Task 3 · Game engine (question gen + SRS + adaptive)"]
  T3 --> T4["Task 4 · Play screen (no-reload, animations, TTS)"]
  T4 --> T5["Task 5 · Level map + XP + streaks + daily challenge"]
  T5 --> T6["Task 6 · Gamification: achievements, mistake deck, leaderboard"]
  T6 --> T7["Task 7 · Profile + settings + stats"]
  T7 --> T8["Task 8 · Docs, polish & verify"]
```

> 💡 **Recommendations baked into this plan (the "smekalka"):** spaced repetition (SM-2),
> adaptive question sampling, Italian TTS pronunciation, a Duolingo-style level map, daily
> streak + daily challenge, a mistake-review deck, combo/stars scoring, and achievements. Each
> is introduced in the task where it earns its keep — see the callouts marked 💡.

---

## ⚙️ Setup — Scaffold the project

**Context:** Empty `verbi-game/` directory. Building a Next.js App Router app in TypeScript with
Tailwind. This step only scaffolds and installs; no features yet.

**Model:** Sonnet 4.6 (mechanical scaffolding — no deep reasoning needed).

**Prompt:**
```
Scaffold a Next.js 14+ App Router project in the current `verbi-game/` directory using
TypeScript, Tailwind CSS, ESLint, the `src/` directory, and the `@/*` import alias. Do NOT
initialize a new git repo (this is already inside one).

Then install and initialize these dependencies:
- Data: better-sqlite3, drizzle-orm, drizzle-kit, @types/better-sqlite3
- Auth: argon2 (password hashing), jose (sign/verify the session JWT cookie)
- Forms/validation: react-hook-form, zod, @hookform/resolvers
- Client state: zustand
- Server sync: @tanstack/react-query
- Animation/feel: framer-motion, canvas-confetti, @types/canvas-confetti
- Dates: date-fns
- UI: initialize shadcn/ui (button, input, card, dialog, progress, badge, avatar,
  tooltip, tabs, sonner/toast) and lucide-react for icons

Add npm scripts: `db:generate` (drizzle-kit generate), `db:migrate` (apply migrations),
`db:seed` (run the seed script). Add a `verbi-game/.gitignore` for `verbi.db`, `verbi.db-*`,
`node_modules`, `.next`, and `.env*`. Create a `.env.example` with `SESSION_SECRET=`. Show me
the final package.json scripts block and confirm `npm run dev` boots a blank page.
```

---

## 🗄️ Task 1 — DB schema, verb dataset & conjugation rule engine

**Context:** Scaffold done. Define the SQLite schema with Drizzle, build the **regular-verb
conjugation rule engine**, store **irregular verbs** explicitly, and seed a starter verb list +
the ordered level map. This is the single source of truth every answer is checked against, so it
must be exactly right.

**Model:** Opus 4.8 (conjugation correctness + schema relations have downstream impact on every
later task).

**Prompt:**
```
Create the Drizzle schema at `src/db/schema.ts` with these tables (see the data-model table in
PROMPTS.md "Design decisions"): users, verbs, conjugations, game_levels, user_progress,
level_results, achievements. Add Drizzle relations (users -> user_progress/level_results/
achievements; verbs -> conjugations/user_progress). Store `settings` as JSON text. Use text
ISO-8601 for timestamps.

Create `src/db/index.ts`: a single better-sqlite3 connection to `verbi.db` at the project root,
wrapped with drizzle(), with `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL`, guarded
against Next.js dev hot-reload creating multiple connections. Create `drizzle.config.ts` and
`src/db/migrate.ts`; generate and apply the initial migration.

Build `src/lib/conjugation/rules.ts` — a pure, well-tested RULE ENGINE for REGULAR verbs:
- conjugate(infinitive, { mood, tense, person }) -> string, for the Indicativo tenses
  presente, imperfetto, passato remoto, futuro semplice, plus Condizionale presente and
  Congiuntivo presente/imperfetto, for -are/-ere/-ire regular verbs across all 6 persons
  (io, tu, lui/lei, noi, voi, loro).
- Handle passato prossimo as auxiliary (avere/essere) + past participle, with the regular
  participle rules (-ato/-uto/-ito); expose the participle helper separately.
- Keep it PURE (no DB), fully typed with a Mood/Tense/Person union, and documented with the
  ending tables you used so it's auditable.

Build `src/lib/conjugation/index.ts` — conjugateVerb(verb, {mood,tense,person}) that returns the
IRREGULAR form from the conjugations table when `verb.is_irregular`, otherwise falls back to the
rule engine. Irregulars ALWAYS override.

Create `src/db/seed.ts` and run it:
- Seed ~40 high-frequency verbs ranked by frequency: the core irregulars essere, avere, fare,
  andare, stare, dare, dire, potere, volere, dovere, sapere, venire, uscire, bere, and a solid
  set of regulars across all three groups (parlare, mangiare, lavorare, credere, vendere,
  dormire, partire, capire[-isc-], finire[-isc-], ...). For each irregular, insert its
  conjugations rows for at least presente + passato prossimo (participle) + futuro.
- Seed the ordered game_levels map (see Task 5 for the progression). Make seeding idempotent.

Write `src/lib/conjugation/rules.test.ts` with spot-checks: parlare presente (parlo/parli/parla/
parliamo/parlate/parlano), credere, dormire, capire (-isc- forms capisco/capisci/...), and a few
futuro/condizionale forms. Run the tests and confirm they pass before finishing.
```

> 💡 A rule engine for regulars + a small irregular table is the sweet spot: you get *thousands*
> of correct conjugations from ~40 seed verbs without hand-typing every cell, and irregulars
> (the ones learners actually struggle with) are curated and exact.

---

## 🔐 Task 2 — Password auth & sessions (save / continue)

**Context:** Schema exists. Build the account system so a player can **register with a
username + password**, **log in**, and have an httpOnly session cookie that lets them **continue
their saved game** later. All game progress is keyed to `users.id`.

**Model:** Opus 4.8 (auth correctness + secure session handling is security-sensitive).

**Prompt:**
```
Build password-based auth for Verbi. No email, no OAuth — just username + password as a game
save.

Create `src/lib/auth/password.ts`: hashPassword(plain) and verifyPassword(hash, plain) using
argon2 (argon2id defaults).

Create `src/lib/auth/session.ts` using `jose`:
- createSession(userId): sign a JWT with the user id, 30-day expiry, and set it as an httpOnly,
  sameSite=lax, secure-in-prod cookie named `verbi_session`. Secret from process.env.SESSION_SECRET.
- getSession(): read + verify the cookie in a Server Component / route handler, return the userId
  or null. destroySession(): clear the cookie.

Create `src/lib/validation.ts` (shared Zod): credentialsSchema { username: 3-20 chars,
alphanumeric + _; password: min 8 chars }.

Expose Server Actions (or route handlers) in `src/app/(auth)/actions.ts`:
- register(form): validate, reject if username taken, hash password, create the user row with
  starting state (xp 0, level 1, hearts 5, streak 0), create a session, redirect to the map.
- login(form): validate, look up user, verifyPassword; on success create a session, update
  last_played_at, redirect to the map; on failure return a generic "invalid credentials" error
  (never reveal which field was wrong).
- logout(): destroySession + redirect to the landing page.

Build `src/app/(auth)/login/page.tsx` and `register/page.tsx`: a single clean card (Tailwind +
shadcn) with React Hook Form + zodResolver, inline errors, a loading state on submit, and a link
to switch between login/register. Autofocus username.

Add `src/middleware.ts` (or a layout guard) that redirects unauthenticated users away from the
game routes to /login, and logged-in users away from /login to the map.

Create a `getCurrentUser()` helper used across the app. Confirm end-to-end: register a user,
log out, log back in, and land back on the map — no page errors.
```

> 💡 Hash with argon2 and keep the session in an httpOnly cookie, not localStorage — localStorage
> is readable by any injected script. Generic "invalid credentials" errors avoid username
> enumeration. This is a game, but doing auth right is cheap and worth the habit.

---

## 🎮 Task 3 — Game engine (question generation + SRS + adaptive difficulty)

**Context:** Accounts + conjugation data exist. Build the **brain** of the game: given a player
and a level, produce the next question, grade the answer, update spaced-repetition state, and
decide what to show next based on the player's weaknesses. This is pure logic, separated from UI,
so it can be unit-tested.

**Model:** Opus 4.8 (the SRS math + adaptive sampling + answer normalization is the pedagogical
core and the trickiest logic in the app).

**Prompt:**
```
Build the game engine as pure, typed, tested modules under `src/lib/game/`.

1) `question.ts` — a Question = { verb, mood, tense, person, prompt, kind }, where `kind` is one
   of: "type" (free-type the form), "multiple_choice" (4 options), "fill_blank" (the form in a
   short Italian sentence with a gap). generateQuestion(level, pool) builds a question from a
   chosen (verb, tense, person) item. For multiple_choice, generate 3 plausible distractors
   (same verb different person, or a regularized form of an irregular — common real mistakes),
   not random noise.

2) `answer.ts` — normalizeAnswer(s): lowercase, trim, collapse spaces, and map accent-less vowels
   to a canonical compare form (so "parlo" matches, and typing "perche" for "perché" is handled).
   gradeAnswer(question, userInput) -> { correct: boolean, expected, accentPerfect: boolean }:
   correct if normalized forms match; accentPerfect true only if the raw input had the right
   accents. This lets the UI accept accent-less input but still nudge toward correct orthography.

3) `srs.ts` — an SM-2-lite scheduler over user_progress rows keyed by (verb, tense, person):
   on each answer, update mastery (0-5), ease factor, interval_days, and next_review_at. Correct
   answers grow the interval; wrong answers reset mastery and schedule a near-term review.
   dueItems(userId, now) returns items whose next_review_at <= now.

4) `sampler.ts` — adaptive selection. buildPool(user, level): combine (a) due SRS items, (b)
   items from this level's tense/verb-group the player hasn't mastered, weighted toward the
   player's "edge" (mastery 1-3), and (c) a little new material. Avoid repeating the exact same
   item twice in a row. Return an ordered list for a run of N questions (default 10).

5) `scoring.ts` — pure scoring for a run: base points per correct answer × combo multiplier
   (combo grows with consecutive correct, resets on wrong), a time bonus, hearts logic (start
   with 5, wrong answer costs 1, run ends at 0), and star rating (0-3 stars from accuracy +
   combo). Return { score, accuracy, maxCombo, stars, xpEarned }.

Write unit tests (`*.test.ts`) for answer normalization/grading, the SRS interval transitions
(correct grows, wrong resets), distractor generation, and scoring/stars. Run them and confirm
green. Keep every module free of React and DB imports — pass data in, return data out.
```

> 💡 SM-2 spaced repetition + an adaptive sampler is the difference between "a quiz" and "a tutor
> that gets you fluent." The player always practices what they're about to forget and what sits
> just past their current ability — proven to accelerate retention.

---

## 🕹️ Task 4 — Play screen (no-reload game loop, animations, TTS)

**Context:** Engine is ready. Build the actual **play experience**: load a level's question
pool once, then run the entire loop **client-side with zero page reloads** — animated question
cards, instant feedback, hearts, combo, and Italian **text-to-speech** so the player hears each
form. Progress is persisted via mutations, not navigation.

**Model:** Opus 4.8 (the client state machine + optimistic persistence + a11y is the heart of the
UX).

**Prompt:**
```
Build the play loop. The entire run happens without a full navigation after the level loads.

Server side:
- `GET /api/levels/[id]/session` (route handler): authenticate via getCurrentUser, call the
  sampler to build a 10-question pool for this user+level, and return it (strip the answer from
  question payloads sent to the client — grade on the client for responsiveness BUT also expose
  `POST /api/levels/[id]/complete` that re-validates the final result server-side before awarding
  XP, so the client can't fake a score).
- `POST /api/progress`: accept a graded answer event { verbId, tense, person, correct,
  accentPerfect } and apply the SRS update (srs.ts) for the current user. Debounce-friendly:
  accept a batch array too.

Client side — a Zustand store `src/lib/game/store.ts` holding: pool, currentIndex, hearts,
combo, score, status ('playing'|'won'|'lost'), and answers log. Actions: answer(input) grades
via the engine, updates combo/hearts/score, pushes an SRS event to a queue, advances the index,
and sets status on hearts==0 or pool exhausted.

Build `src/app/play/[levelId]/page.tsx` + components under `src/components/game/`:
- QuestionCard: shows the pronoun + infinitive + target tense ("io • parlare • presente"),
  and an input (free-type), or 4 option buttons (multiple_choice), or a sentence with a gap
  (fill_blank). Enter submits; autofocus the field.
- Feedback: on answer, animate correct (green, +points, combo bump, confetti on milestones) or
  wrong (shake, show the expected form, lose a heart) with Framer Motion. If correct but not
  accentPerfect, show the properly-accented form as a gentle correction.
- HUD: hearts row, combo multiplier, score, and a progress bar (question i of N) — all animated,
  no reload.
- A 🔊 button on every question/feedback that speaks the Italian form with the Web Speech API
  (speechSynthesis, lang 'it-IT'); pick an Italian voice if available. Make it optional/toggle.
- Results screen (status 'won'/'lost'): stars, accuracy, max combo, XP earned, "retry" and
  "back to map" — rendered in-place by swapping component state, NOT by navigating.

On run end, flush the SRS event queue to /api/progress and call /api/levels/[id]/complete, then
update the map. Handle loading + error states. Ensure keyboard-only play works and is accessible
(aria-live for feedback).
```

> 💡 Free TTS via the browser's Web Speech API gives real Italian pronunciation at zero cost —
> hearing the form while reading it is a huge boost for recall and for actually *speaking* later.
> Grading client-side keeps it instant; re-validating the final score server-side keeps it honest.

---

## 🗺️ Task 5 — Level map, XP, streaks & daily challenge

**Context:** A single level is fully playable. Now build the **progression**: a visual map of
levels that unlock as the player earns XP and stars, a **leveling curve** that raises difficulty
(more tenses, more irregulars, faster timers, type-instead-of-choose), a daily **streak**, and a
**daily challenge** for a reason to return every day.

**Model:** Opus 4.8 (the unlock rules + difficulty curve + streak logic shape the whole arc).

**Prompt:**
```
Design and build the progression.

Define the seeded level map (extend Task 1's seed if needed) as an ordered arc that ramps
difficulty, e.g.:
  1. Presente · regular -are (multiple_choice)
  2. Presente · regular -ere/-ire (multiple_choice)
  3. Presente · essere & avere (type)
  4. Presente · core irregulars fare/andare/stare (type)
  5. Passato prossimo · avere + regular participles (fill_blank)
  6. Passato prossimo · essere + agreement (fill_blank)
  7. Imperfetto · mixed regulars (type)
  8. Futuro semplice · mixed (type)
  9. Condizionale presente · mixed (type)
  10. BOSS · mixed tenses + irregulars, fewer hearts, time pressure
Each level stores: order, title, mood, tense, verb_group, mode, required_xp, description. Later
levels use harder `mode` (type > fill_blank > multiple_choice) and tighter scoring.

Build `src/lib/game/progression.ts`:
- isLevelUnlocked(user, level): unlocked if user.xp >= required_xp AND the previous level has
  >= 1 star in level_results.
- applyRunResult(user, level, result): add xpEarned, recompute user.level from an XP curve
  (e.g. level = floor(sqrt(xp/50))+1), upsert the best stars/score into level_results.
- updateStreak(user, now): if last_played_at was yesterday -> streak+1; today -> unchanged;
  older/none -> reset to 1. Store with date-fns, comparing calendar days.

Build the map UI `src/app/map/page.tsx` + `src/components/map/`:
- A vertical/zig-zag path of level nodes (Framer Motion), each showing lock state, earned stars,
  and title. Locked nodes are dimmed with the unlock requirement in a tooltip; the next playable
  node is highlighted. Tapping an unlocked node navigates to /play/[levelId].
- A top HUD: level badge, XP progress bar to next level, hearts, and the 🔥 streak count.
- A "Daily Challenge" card: one generated run per calendar day (seeded by the date so it's the
  same mix all day) mixing the player's due SRS items + a random tense; completing it grants
  bonus XP and protects the streak. Show "done today" state after completion.

Wire applyRunResult + updateStreak into the Task 4 completion flow. Confirm: finishing level 1
unlocks level 2, XP bar and streak update live, and a locked level cannot be opened.
```

> 💡 A visible map + unlock gates give the player a sense of journey; the daily challenge +
> streak are the habit hook. Ramping the input *mode* (choose → fill → type) is a cleaner
> difficulty lever than just "harder verbs," because recall-typing is far harder than recognition.

---

## 🏆 Task 6 — Gamification: achievements, mistake-review deck & leaderboard

**Context:** The core game loops daily. Add the retention layer: **achievements** for milestones,
a **mistake-review deck** that lets the player drill exactly the items they've gotten wrong
(pure SRS value), and a **leaderboard** for a little competition.

**Model:** Sonnet 4.6 (mostly querying + rendering on top of the engine that already exists).

**Prompt:**
```
Build three retention features on top of the existing engine.

1) Achievements — `src/lib/game/achievements.ts` with a catalog of rules, e.g.: first_win,
   streak_7, streak_30, combo_10, perfect_level (100% accuracy), hundred_correct, tense_master
   (all levels of a tense at 3 stars), irregular_slayer. After each run + streak update, evaluate
   the catalog against the user's stats and insert any newly-earned rows into `achievements`
   (idempotent by (user_id, key)). Return newly-unlocked ones so the UI can toast + confetti them.
   Add an achievements grid to the profile (earned vs locked, with descriptions).

2) Mistake-review deck — a route `/review` and `GET /api/review`: pull the user's weakest
   user_progress items (lowest mastery / most wrong_count / due now) and run them through the SAME
   play loop component from Task 4 (reuse it; just feed a pool built from mistakes). This is the
   single highest-value study mode, so make it one tap from the map HUD.

3) Leaderboard — `GET /api/leaderboard` returning top users by xp (and a separate "longest
   streak" board). Render `src/app/leaderboard/page.tsx` as a simple table with rank, username,
   xp/streak, highlighting the current user's row. Only expose username + xp/streak (never
   password or internal fields).

Confirm: earning a milestone toasts an achievement, the review deck serves real past mistakes,
and the leaderboard ranks users correctly.
```

> 💡 The mistake-review deck is where the SRS engine pays off visibly — it turns every error into
> targeted practice. Achievements + leaderboard add "one more run" pull without compromising the
> learning.

---

## 👤 Task 7 — Profile, settings & stats

**Context:** All game systems exist. Give the player a home base: their stats, their progress,
and the knobs that make the game theirs (and accessible).

**Model:** Sonnet 4.6 (presentation + wiring existing data).

**Prompt:**
```
Build `src/app/profile/page.tsx` for the logged-in user:
- Header: avatar (initials), username, current level + XP bar, 🔥 streak, member-since.
- Stats cards: total correct, overall accuracy, verbs seen, verbs "mastered" (mastery 5),
  best combo, levels at 3 stars. Compute from user_progress + level_results.
- A small "mastery by tense" breakdown (e.g. a bar per tense showing % mastered) so the player
  sees exactly where they're weak — this doubles as a study recommendation.
- The achievements grid from Task 6.

Build `src/app/settings/page.tsx` writing to users.settings (JSON):
- Sound/TTS on-off and TTS voice/speed.
- "Accent strictness": lenient (accept accent-less) vs strict (require accents) — feeds
  gradeAnswer from Task 3.
- Questions-per-run (8/10/15) and reduced-motion toggle (respect prefers-reduced-motion and gate
  Framer Motion animations behind it for accessibility).
- Change password (require current password), and log out.
- Danger zone: reset progress (confirm dialog; wipes user_progress + level_results but keeps the
  account).

Persist settings via a Server Action and have the game read them (TTS, accent strictness, run
length, motion). Confirm a settings change actually changes play behavior.
```

---

## 📝 Task 8 — Docs, polish & verify

**Context:** Feature-complete. Write the README, do a full play-through, confirm auth + save/
continue, difficulty ramp, no-reload loop, SRS resurfacing, and that `verbi.db` stays out of git.

**Model:** Opus 4.8 (accurate cross-referencing of all systems + a thorough verification pass).

**Prompt:**
```
Write `verbi-game/README.md`:
- "Created by Denys Kubrakov <dkbeetroot@gmail.com>" author line.
- What Verbi is (1-2 paragraphs): a browser game that teaches Italian verb conjugation through a
  progressively harder level map, with password-saved progress and a spaced-repetition engine.
- The stack table (Next.js, Tailwind + shadcn/ui, Framer Motion, Zustand, TanStack Query,
  better-sqlite3 + Drizzle, argon2 + jose, Zod, Web Speech API).
- The learning design: rule engine + irregular table, SM-2 SRS, adaptive sampler, difficulty
  curve (choose → fill → type; more tenses/irregulars), daily challenge + streak.
- An ASCII diagram of the flow: login → map → play loop (engine ↔ SRS) → results → map.
- How to run (install, db:generate, db:migrate, db:seed, set SESSION_SECRET, dev), where the save
  data lives (verbi.db) and how to back it up.
- A short "how to play" + "how progress is saved/continued" walkthrough.

Then verify end-to-end and report results:
1. Register a user, play level 1, log out, log back in -> progress and XP are still there.
2. Finish level 1 -> level 2 unlocks; a locked level cannot be opened.
3. Play a full run with NO page reload (watch the network tab: only session/progress/complete
   calls, no document navigations mid-run).
4. Get a verb wrong, then confirm it resurfaces sooner (SRS) in the review deck / next run.
5. Toggle accent strictness and TTS in settings -> play behavior changes accordingly.
6. Confirm the server rejects a tampered /complete payload (can't award fake XP).
7. Confirm `git status` does NOT show verbi.db (or WAL files).
Fix anything that fails, then summarize what was verified.
```

---

## 🚀 Run

```bash
cd verbi-game
npm install
cp .env.example .env        # then set SESSION_SECRET to a long random string
npm run db:generate         # create migration from schema
npm run db:migrate          # apply to verbi.db
npm run db:seed             # insert verbs, irregulars & the level map
npm run dev                 # http://localhost:3000
```

Your save data lives in `verbi-game/verbi.db` — back it up by copying that file. Log in with your
username + password on any run to continue where you left off.

---

## 🔀 PR checklist

- [ ] Setup + all 8 tasks committed in logical steps.
- [ ] `verbi.db` / WAL files and `.env` are git-ignored and absent from `git status`.
- [ ] Passwords are argon2-hashed; session is an httpOnly cookie; `/complete` is server-validated.
- [ ] The full play loop runs with **no page reloads**; only data calls hit the server mid-run.
- [ ] Difficulty ramps across the level map (tense + verb-group + input-mode) and gates unlocks.
- [ ] SRS resurfaces missed verbs; the mistake-review deck drills real past mistakes.
- [ ] Conjugation rule engine has passing unit tests; irregulars override the rules.
- [ ] README documents run steps, learning design, and how save/continue works.
- [ ] Author: Denys Kubrakov <dkbeetroot@gmail.com>
```
