# 🇮🇹 Verbi — Learn Italian Verbs

> Created by **Denys Kubrakov** <dkbeetroot@gmail.com>

**Verbi** is a browser game for mastering **Italian verb conjugation**. You create an account with
a username + password (your "game save"), then play through a map of **progressively harder
levels** — regular `-are/-ere/-ire`, then the essential irregulars, then new tenses, up to a mixed
boss round. A **spaced-repetition engine** remembers exactly which forms you keep getting wrong and
resurfaces them at the right moment, so you actually *retain* what you practice.

Everything runs with **no page reloads**: the whole play loop (answering, feedback, hearts, combo,
level-up) is client-side React; the server is only touched to load a level and to persist progress.
Log back in with your password on any device/run to **continue where you left off**.

---

## ✨ Features

- **Password-saved progress** — argon2-hashed passwords, httpOnly session cookie. Log in to continue.
- **Adaptive, no-reload play loop** — free-type, multiple-choice, and fill-the-blank questions with
  animated feedback, hearts (lives), a combo multiplier, and 3-star scoring.
- **Spaced repetition (SM-2 lite)** — missed forms come back sooner; the sampler biases practice to
  your "edge" (the forms you're mid-learning).
- **Correct-by-construction conjugation** — a rule engine generates regular forms; curated irregular
  tables always override it. The engine refuses to ask a question it can't answer correctly.
- **Italian text-to-speech** — hear every form via the browser's Web Speech API (free, offline).
- **Level map + XP + daily streak + daily challenge** — a visual journey with unlock gates and a
  reason to come back every day.
- **Mistake-review deck, achievements, leaderboard** — drill your own errors; earn badges; compete.
- **Settings** — sound/TTS speed, accent strictness, questions-per-run, reduced motion, change
  password, reset progress.
- **Server-authoritative scoring** — the final score is re-graded on the server from your actual
  inputs, so a tampered client can't award itself XP.

---

## 🧱 Tech stack

| Area | Choice |
|------|--------|
| Framework | Next.js 14 (App Router) + TypeScript |
| Styling | Tailwind CSS + a small hand-rolled UI kit |
| Animation | Framer Motion · canvas-confetti |
| Client state | Zustand (the run) · TanStack Query (server sync) |
| Database | SQLite via `better-sqlite3` + Drizzle ORM |
| Auth | argon2 (password hashing) · `jose` (signed httpOnly JWT cookie) |
| Validation | Zod + React Hook Form |
| Pronunciation | Web Speech API (`speechSynthesis`, `it-IT`) |
| Dates | date-fns |
| Tests | Vitest (conjugation engine + game logic) |

---

## 🧠 Learning design

- **Rule engine + irregular tables.** `src/lib/conjugation/` synthesizes regular forms (presente,
  imperfetto, passato remoto, futuro, condizionale, congiuntivo, + passato prossimo composition)
  with Italian orthography fixups (`-care/-gare`, `-iare`, participle agreement). ~90 seed verbs →
  thousands of correct forms. The 14 core irregulars are **fully tensed** (hand-written where
  irregular, engine-computed where regular), so the late/boss levels can mix *every verb across
  every tense* without ever showing a wrong answer. New verbs are a one-line addition to
  `src/lib/game/verb-dataset.ts`.
- **SM-2 spaced repetition** (`srs.ts`) schedules each `(verb, tense, person)` item: correct answers
  grow the interval, wrong answers reset mastery and schedule a near-term review.
- **Adaptive sampler** (`sampler.ts`) prioritizes due items, then your learning edge (mastery 1-3),
  then fresh material — and never serves a combination the engine can't conjugate reliably.
- **Difficulty curve** ramps the *input mode* (multiple-choice → fill-blank → free-type), the
  *tenses*, and the *verb set* (regular → essential irregulars → mixed boss with fewer hearts).

---

## 🗺️ Flow

```
 register / login
        │  (password → httpOnly session cookie)
        ▼
      /map ──────────── daily challenge ─────────┐
        │  pick an unlocked node                  │
        ▼                                         ▼
  /play/[levelId] ──────────────────────►  /play/daily , /review
        │                                         │
   GET /api/levels/[id]/session                   │ (reuse the same play loop)
        │  sampler → questions                     │
        ▼                                         │
  ┌─ client run loop (Zustand) ─ no reloads ─┐    │
  │  question → grade → feedback → next       │    │
  │  hearts / combo / score / TTS / confetti  │    │
  └───────────────────────────────────────────┘    │
        │  on finish: flush answers                 │
        ▼                                           ▼
  POST /api/levels/[id]/complete   POST /api/progress
        │  re-grade (authoritative) → SRS + XP + streak + stars + achievements
        ▼
   back to /map  (unlocks, XP bar, streak update)
```

---

## 🚀 Run it

```bash
cd verbi-game
npm install
cp .env.example .env                 # then set SESSION_SECRET (e.g. openssl rand -base64 32)
npm run db:generate                  # create migration from the schema
npm run db:migrate                   # apply to verbi.db
npm run db:seed                      # insert verbs, irregular forms & the 13-level map
npm run dev                          # http://localhost:3000
```

Then open the app, **Register** a username + password, and start on the map.

### Tests

```bash
npm test        # conjugation engine + game logic (answer grading, SRS, scoring, sampler)
```

---

## 💾 Where your save lives & how to continue

All progress is stored in **`verbi-game/verbi.db`** (git-ignored — your data never lands in the
repo). Each account's XP, stars, streak, achievements, and per-form SRS state are keyed to its user
row. To **continue a game**, just log in again with the same username + password. To back up a save,
copy `verbi.db`.

---

## 🎮 How to play

1. **Register** — pick a username + password (this is your save).
2. **Map** — the highlighted node is your next level; locked nodes show the XP they need.
3. **A run** — answer each prompt (type the form, pick an option, or fill the blank). Press 🔊 to
   hear it. Correct answers build a combo; wrong answers cost a heart.
4. **Finish** — earn 1-3 stars and XP; ≥1 star unlocks the next level.
5. **Keep the habit** — do the **Daily Challenge** for bonus XP and to protect your 🔥 streak, and
   use **Review** to drill exactly the forms you've been missing.

Accents are forgiving by default (`parlo` is accepted for `parlò`) but the game shows you the
correct accented form — switch on **Strict accents** in Settings to require them.
