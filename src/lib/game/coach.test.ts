import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import {
  coachAcceptedVariants,
  coachExercises,
  coachWrongVariants,
  gameLevels,
  verbs,
  type User,
} from "@/db/schema";
import { getCoachContent, gradeCoachAnswer } from "./coach";

/**
 * T4 — getCoachContent(tense, user): unlock check (reusing the existing per-level unlock
 * walk) + rule explanation (grammar.ts, AC-07) + next exercise prompt (coach-repo.ts, T3).
 */

function freshDb() {
  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  return { sqlite, db };
}

let openDbs: Database.Database[] = [];

afterEach(() => {
  for (const sqlite of openDbs) sqlite.close();
  openDbs = [];
});

function baseUser(overrides: Partial<User> = {}): User {
  return {
    id: 1,
    username: "tester",
    passwordHash: "x",
    xp: 0,
    level: 1,
    hearts: 5,
    streakCount: 0,
    lastPlayedAt: null,
    settings: "{}",
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("getCoachContent (T4)", () => {
  it("returns the rule explanation + next exercise prompt for an unlocked tense (AC-01 happy path)", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    db.insert(gameLevels)
      .values({
        order: 1,
        title: "Presente · -are",
        mood: "indicativo",
        tense: "presente",
        verbGroup: "-are",
        mode: "multiple_choice",
        requiredXp: 0,
        description: "Regular -are verbs in the present tense.",
      })
      .run();
    const [verb] = db
      .insert(verbs)
      .values({ infinitive: "parlare", english: "to speak", group: "-are", frequencyRank: 1 })
      .returning()
      .all();
    const [exercise] = db
      .insert(coachExercises)
      .values({
        tense: "presente",
        verbId: verb.id,
        person: "1s",
        type: "single_word",
        prompt: "io ___ (parlare)",
        order: 1,
      })
      .returning()
      .all();

    const result = getCoachContent("presente", baseUser(), db);

    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") throw new Error("expected ok");
    expect(result.tense).toBe("presente");
    expect(result.grammar.title).toBe("Presente · regular -are");
    expect(result.practiceAvailable).toBe(true);
    expect(result.nextExercise).toEqual({
      exerciseId: exercise.id,
      type: "single_word",
      person: "1s",
      prompt: "io ___ (parlare)",
    });
  });

  it("shows the rule but marks practice unavailable when the tense has zero authored exercises (AC-01 edge)", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    db.insert(gameLevels)
      .values({
        order: 1,
        title: "Presente · -are",
        mood: "indicativo",
        tense: "presente",
        verbGroup: "-are",
        mode: "multiple_choice",
        requiredXp: 0,
        description: "Regular -are verbs in the present tense.",
      })
      .run();

    const result = getCoachContent("presente", baseUser(), db);

    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") throw new Error("expected ok");
    expect(result.practiceAvailable).toBe(false);
    expect(result.nextExercise).toBeNull();
    expect(result.grammar.title).toBe("Presente · regular -are");
  });

  it("blocks access and returns the unlocking level's id when the tense isn't unlocked (AC-06)", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    db.insert(gameLevels)
      .values({
        order: 1,
        title: "Presente · -are",
        mood: "indicativo",
        tense: "presente",
        verbGroup: "-are",
        mode: "multiple_choice",
        requiredXp: 0,
        description: "Regular -are verbs in the present tense.",
      })
      .run();
    const [imperfettoLevel] = db
      .insert(gameLevels)
      .values({
        order: 2,
        title: "Imperfetto · tutti",
        mood: "indicativo",
        tense: "imperfetto",
        verbGroup: "mixed",
        mode: "type",
        requiredXp: 99999,
        description: "The imperfect across all verbs.",
      })
      .returning()
      .all();

    const result = getCoachContent("imperfetto", baseUser({ xp: 0 }), db);

    expect(result).toEqual({ kind: "locked", unlocksAtLevelId: imperfettoLevel.id });
  });

  it("returns not_found for an unknown tense string", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);

    const result = getCoachContent("future_anterior", baseUser(), db);

    expect(result).toEqual({ kind: "not_found" });
  });

  it("treats a missing grammar.ts entry for the tense/verbGroup combo as not_found", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    db.insert(gameLevels)
      .values({
        order: 1,
        title: "Presente · unlisted group",
        mood: "indicativo",
        tense: "presente",
        verbGroup: "irregular", // not one of grammar.ts's presente verbGroup branches
        mode: "type",
        requiredXp: 0,
        description: "d",
      })
      .run();

    const result = getCoachContent("presente", baseUser(), db);

    expect(result).toEqual({ kind: "not_found" });
  });

  it("never includes variant/category/accepted/wrong fields in the returned content (QG-2)", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    db.insert(gameLevels)
      .values({
        order: 1,
        title: "Presente · -are",
        mood: "indicativo",
        tense: "presente",
        verbGroup: "-are",
        mode: "multiple_choice",
        requiredXp: 0,
        description: "Regular -are verbs in the present tense.",
      })
      .run();
    const [verb] = db
      .insert(verbs)
      .values({ infinitive: "parlare", english: "to speak", group: "-are", frequencyRank: 1 })
      .returning()
      .all();
    db.insert(coachExercises)
      .values({
        tense: "presente",
        verbId: verb.id,
        person: "1s",
        type: "single_word",
        prompt: "io ___ (parlare)",
        order: 1,
      })
      .run();

    const result = getCoachContent("presente", baseUser(), db);

    const serialized = JSON.stringify(result);
    expect(serialized).not.toMatch(/variant/i);
    expect(serialized).not.toMatch(/category/i);
    expect(serialized).not.toMatch(/accepted/i);
    expect(serialized).not.toMatch(/wrong/i);
  });
});

/**
 * T5 — gradeCoachAnswer(tense, exerciseId, answer, user): re-checks the same unlock state as
 * T4, grades against accepted/wrong variants (AC-02/AC-03/AC-04/AC-04b/AC-05), never leaks the
 * variant lists themselves (QG-2).
 */
describe("gradeCoachAnswer (T5)", () => {
  function seedUnlockedPresente(db: ReturnType<typeof freshDb>["db"]) {
    const [level] = db
      .insert(gameLevels)
      .values({
        order: 1,
        title: "Presente · -are",
        mood: "indicativo",
        tense: "presente",
        verbGroup: "-are",
        mode: "multiple_choice",
        requiredXp: 0,
        description: "Regular -are verbs in the present tense.",
      })
      .returning()
      .all();
    const [verb] = db
      .insert(verbs)
      .values({ infinitive: "parlare", english: "to speak", group: "-are", frequencyRank: 1 })
      .returning()
      .all();
    return { level, verb };
  }

  function seedExercise(
    db: ReturnType<typeof freshDb>["db"],
    verbId: number,
    opts: { tense?: string; order?: number; type?: "single_word" | "full_sentence"; prompt?: string } = {},
  ) {
    const [exercise] = db
      .insert(coachExercises)
      .values({
        tense: opts.tense ?? "presente",
        verbId,
        person: "1s",
        type: opts.type ?? "single_word",
        prompt: opts.prompt ?? "io ___ (parlare)",
        order: opts.order ?? 1,
      })
      .returning()
      .all();
    return exercise;
  }

  it("marks a correct single-word answer correct and advances to the next exercise (AC-02)", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const { verb } = seedUnlockedPresente(db);
    const exercise = seedExercise(db, verb.id, { order: 1 });
    const next = seedExercise(db, verb.id, { order: 2, prompt: "tu ___ (parlare)" });
    db.insert(coachAcceptedVariants)
      .values({ exerciseId: exercise.id, variant: "parlo" })
      .run();

    const result = gradeCoachAnswer("presente", exercise.id, "Parlo", baseUser(), db);

    expect(result).toEqual({
      kind: "ok",
      correct: true,
      category: null,
      revealedAnswer: null,
      nextExercise: {
        exerciseId: next.id,
        type: "single_word",
        person: "1s",
        prompt: "tu ___ (parlare)",
      },
    });
  });

  it("marks a correct full-sentence answer correct (AC-03)", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const { verb } = seedUnlockedPresente(db);
    const exercise = seedExercise(db, verb.id, {
      order: 1,
      type: "full_sentence",
      prompt: "Io ___ italiano. (parlare)",
    });
    db.insert(coachAcceptedVariants)
      .values({ exerciseId: exercise.id, variant: "io parlo italiano" })
      .run();

    const result = gradeCoachAnswer("presente", exercise.id, "Io parlo italiano", baseUser(), db);

    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") throw new Error("expected ok");
    expect(result.correct).toBe(true);
    expect(result.category).toBeNull();
    expect(result.revealedAnswer).toBeNull();
  });

  it("marks a wrong answer wrong with the single matching starter category and reveals the correct answer (AC-04)", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const { verb } = seedUnlockedPresente(db);
    const exercise = seedExercise(db, verb.id, { order: 1 });
    db.insert(coachAcceptedVariants)
      .values({ exerciseId: exercise.id, variant: "parlo" })
      .run();
    db.insert(coachWrongVariants)
      .values({ exerciseId: exercise.id, variant: "parla", category: "wrong_ending" })
      .run();

    const result = gradeCoachAnswer("presente", exercise.id, "parla", baseUser(), db);

    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") throw new Error("expected ok");
    expect(result.correct).toBe(false);
    expect(result.category).toBe("wrong_ending");
    expect(result.revealedAnswer).toBe("parlo");
    expect(result.nextExercise).toBeNull();
  });

  it("applies starter-category precedence when the answer matches more than one tagged category (AC-04)", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const { verb } = seedUnlockedPresente(db);
    const exercise = seedExercise(db, verb.id, {
      order: 1,
      type: "full_sentence",
      prompt: "Ieri ___ italiano. (parlare, passato prossimo)",
    });
    db.insert(coachAcceptedVariants)
      .values({ exerciseId: exercise.id, variant: "ieri ho parlato italiano" })
      .run();
    db.insert(coachWrongVariants)
      .values([
        { exerciseId: exercise.id, variant: "ieri ha parlato italiano", category: "wrong_ending" },
        {
          exerciseId: exercise.id,
          variant: "ieri ha parlato italiano",
          category: "wrong_auxiliary_agreement",
        },
      ])
      .run();

    const result = gradeCoachAnswer(
      "presente",
      exercise.id,
      "Ieri ha parlato italiano",
      baseUser(),
      db,
    );

    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") throw new Error("expected ok");
    expect(result.correct).toBe(false);
    expect(result.category).toBe("wrong_auxiliary_agreement");
  });

  it("falls back to the other category when the wrong answer matches no authored variant (AC-05)", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const { verb } = seedUnlockedPresente(db);
    const exercise = seedExercise(db, verb.id, { order: 1 });
    db.insert(coachAcceptedVariants)
      .values({ exerciseId: exercise.id, variant: "parlo" })
      .run();
    db.insert(coachWrongVariants)
      .values({ exerciseId: exercise.id, variant: "parla", category: "wrong_ending" })
      .run();

    const result = gradeCoachAnswer("presente", exercise.id, "xyz", baseUser(), db);

    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") throw new Error("expected ok");
    expect(result.correct).toBe(false);
    expect(result.category).toBe("other");
    expect(result.revealedAnswer).toBe("parlo");
  });

  it("falls back to the other category for a full-sentence mismatch that isn't the conjugated verb target (AC-04b)", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const { verb } = seedUnlockedPresente(db);
    const exercise = seedExercise(db, verb.id, {
      order: 1,
      type: "full_sentence",
      prompt: "Io parlo ___. (italiano)",
    });
    db.insert(coachAcceptedVariants)
      .values({ exerciseId: exercise.id, variant: "io parlo italiano" })
      .run();
    // Author-tagged wrong variants only ever encode a verb-target mistake; this answer gets
    // the verb right and a different word wrong, so it matches no wrong-variant row at all.
    db.insert(coachWrongVariants)
      .values({ exerciseId: exercise.id, variant: "io parli italiano", category: "wrong_ending" })
      .run();

    const result = gradeCoachAnswer("presente", exercise.id, "io parlo francese", baseUser(), db);

    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") throw new Error("expected ok");
    expect(result.correct).toBe(false);
    expect(result.category).toBe("other");
  });

  it("still classifies the verb error via starter-category precedence when the verb AND another word are both wrong (AC-04b)", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const { verb } = seedUnlockedPresente(db);
    const exercise = seedExercise(db, verb.id, {
      order: 1,
      type: "full_sentence",
      prompt: "Ieri ___ italiano. (parlare, passato prossimo)",
    });
    db.insert(coachAcceptedVariants)
      .values({ exerciseId: exercise.id, variant: "ieri ho parlato italiano" })
      .run();
    db.insert(coachWrongVariants)
      .values({
        exerciseId: exercise.id,
        variant: "ieri ha parlato italiano",
        category: "wrong_auxiliary_agreement",
      })
      .run();

    // Verb wrong ("ha" instead of "ho") AND a different word also wrong ("francese" instead of
    // "italiano") — this exact full sentence was never authored as a wrong-variant row, but the
    // verb-target mistake must still be recognized and classified, not downgraded to "other".
    const result = gradeCoachAnswer(
      "presente",
      exercise.id,
      "Ieri ha parlato francese",
      baseUser(),
      db,
    );

    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") throw new Error("expected ok");
    expect(result.correct).toBe(false);
    expect(result.category).toBe("wrong_auxiliary_agreement");
  });

  it("falls back to the other category when the submitted answer's token count differs from the accepted form, even though it shares a word with the wrong-variant's verb-target token (AC-04b, T16)", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const { verb } = seedUnlockedPresente(db);
    const exercise = seedExercise(db, verb.id, {
      order: 1,
      type: "full_sentence",
      prompt: "Ieri ___ italiano. (parlare, passato prossimo)",
    });
    db.insert(coachAcceptedVariants)
      .values({ exerciseId: exercise.id, variant: "ieri ho parlato italiano" })
      .run();
    db.insert(coachWrongVariants)
      .values({
        exerciseId: exercise.id,
        variant: "ieri ha parlato italiano",
        category: "wrong_auxiliary_agreement",
      })
      .run();

    // The accepted form is 4 tokens ("ieri ho parlato italiano"); the verb-target span here is
    // index 1 ("ho" vs "ha"). This submitted answer has an EXTRA word ("sempre"), making it 5
    // tokens, but its own token at index 1 happens to be "ha" too — the same word the
    // wrong-variant row diverges on. A length-divergent answer is not the AC-04b "both wrong,
    // same length" case: it must still resolve to "other", not coincidentally match the
    // wrong-variant's starter category via an unguarded span projection.
    const result = gradeCoachAnswer(
      "presente",
      exercise.id,
      "Ieri ha sempre parlato italiano",
      baseUser(),
      db,
    );

    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") throw new Error("expected ok");
    expect(result.correct).toBe(false);
    expect(result.category).toBe("other");
  });

  it("blocks grading and returns the unlocking level's id when the tense is re-locked at submit time (AC-06)", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const { verb } = seedUnlockedPresente(db);
    const exercise = seedExercise(db, verb.id, { order: 1 });
    const [imperfettoLevel] = db
      .insert(gameLevels)
      .values({
        order: 2,
        title: "Imperfetto · tutti",
        mood: "indicativo",
        tense: "imperfetto",
        verbGroup: "mixed",
        mode: "type",
        requiredXp: 99999,
        description: "The imperfect across all verbs.",
      })
      .returning()
      .all();

    const result = gradeCoachAnswer(
      "imperfetto",
      exercise.id,
      "anything",
      baseUser({ xp: 0 }),
      db,
    );

    expect(result).toEqual({ kind: "locked", unlocksAtLevelId: imperfettoLevel.id });
  });

  it("returns not_found when the exerciseId belongs to a different tense than the path tense (stale exerciseId)", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const { verb } = seedUnlockedPresente(db);
    const staleExercise = seedExercise(db, verb.id, { tense: "imperfetto", order: 1 });

    const result = gradeCoachAnswer("presente", staleExercise.id, "parlo", baseUser(), db);

    expect(result).toEqual({ kind: "not_found" });
  });

  it("returns not_found for an exerciseId with no matching coach_exercises row", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    seedUnlockedPresente(db);

    const result = gradeCoachAnswer("presente", 999999, "parlo", baseUser(), db);

    expect(result).toEqual({ kind: "not_found" });
  });

  it("returns nextExercise: null when the correct answer is the last exercise in the tense", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const { verb } = seedUnlockedPresente(db);
    const exercise = seedExercise(db, verb.id, { order: 1 });
    db.insert(coachAcceptedVariants)
      .values({ exerciseId: exercise.id, variant: "parlo" })
      .run();

    const result = gradeCoachAnswer("presente", exercise.id, "parlo", baseUser(), db);

    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") throw new Error("expected ok");
    expect(result.correct).toBe(true);
    expect(result.nextExercise).toBeNull();
  });

  it("never includes the variant/accepted/wrong-variant arrays in the returned result (QG-2)", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const { verb } = seedUnlockedPresente(db);
    const exercise = seedExercise(db, verb.id, { order: 1 });
    db.insert(coachAcceptedVariants)
      .values({ exerciseId: exercise.id, variant: "parlo" })
      .run();
    db.insert(coachWrongVariants)
      .values({ exerciseId: exercise.id, variant: "parla", category: "wrong_ending" })
      .run();

    const result = gradeCoachAnswer("presente", exercise.id, "parla", baseUser(), db);

    const serialized = JSON.stringify(result);
    expect(serialized).not.toMatch(/"variant"/i);
    expect(serialized).not.toMatch(/\baccepted\b/i);
    expect(serialized).not.toMatch(/\bwrongVariants\b/i);
  });
});
