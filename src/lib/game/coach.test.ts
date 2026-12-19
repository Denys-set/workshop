import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { coachExercises, gameLevels, verbs, type User } from "@/db/schema";
import { getCoachContent } from "./coach";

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
