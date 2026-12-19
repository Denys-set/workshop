import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { verbs, coachExercises, coachAcceptedVariants, coachWrongVariants } from "@/db/schema";
import {
  getExerciseByTenseAndOrder,
  getFirstExerciseForTense,
  getAcceptedVariants,
  getWrongVariants,
  getExerciseById,
} from "./coach-repo";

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

function seedVerb(db: ReturnType<typeof freshDb>["db"]) {
  const [verb] = db
    .insert(verbs)
    .values({
      infinitive: "parlare",
      english: "to speak",
      group: "-are",
      frequencyRank: 1,
    })
    .returning()
    .all();
  return verb;
}

function seedExercise(
  db: ReturnType<typeof freshDb>["db"],
  verbId: number,
  tense: string,
  order: number,
) {
  const [exercise] = db
    .insert(coachExercises)
    .values({
      tense,
      verbId,
      person: "1s",
      type: "single_word",
      prompt: `io ___ (parlare) #${order}`,
      order,
    })
    .returning()
    .all();
  return exercise;
}

describe("coach-repo (T3 — Drizzle queries for coach content + grading)", () => {
  it("getFirstExerciseForTense returns the lowest-order row for a tense", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const verb = seedVerb(db);
    seedExercise(db, verb.id, "presente", 2);
    const first = seedExercise(db, verb.id, "presente", 1);
    seedExercise(db, verb.id, "passato_prossimo", 1);

    const result = getFirstExerciseForTense(db, "presente");

    expect(result).not.toBeNull();
    expect(result?.id).toBe(first.id);
    expect(result?.order).toBe(1);
  });

  it("getFirstExerciseForTense returns null when the tense has zero authored exercises", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const verb = seedVerb(db);
    seedExercise(db, verb.id, "presente", 1);

    const result = getFirstExerciseForTense(db, "futuro_semplice");

    expect(result).toBeNull();
  });

  it("getExerciseByTenseAndOrder returns the row at (tense, order)", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const verb = seedVerb(db);
    seedExercise(db, verb.id, "presente", 1);
    const second = seedExercise(db, verb.id, "presente", 2);

    const result = getExerciseByTenseAndOrder(db, "presente", 2);

    expect(result).not.toBeNull();
    expect(result?.id).toBe(second.id);
  });

  it("getExerciseByTenseAndOrder returns null when called past the last order for a tense", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const verb = seedVerb(db);
    seedExercise(db, verb.id, "presente", 1);

    const result = getExerciseByTenseAndOrder(db, "presente", 99);

    expect(result).toBeNull();
  });

  it("getAcceptedVariants returns accepted-variant rows for an exercise", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const verb = seedVerb(db);
    const exercise = seedExercise(db, verb.id, "presente", 1);
    db.insert(coachAcceptedVariants)
      .values([
        { exerciseId: exercise.id, variant: "parlo" },
        { exerciseId: exercise.id, variant: "parlo!" },
      ])
      .run();

    const result = getAcceptedVariants(db, exercise.id);

    expect(result.map((r) => r.variant).sort()).toEqual(["parlo", "parlo!"]);
  });

  it("getAcceptedVariants returns an empty array when an exercise has no accepted variants", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const verb = seedVerb(db);
    const exercise = seedExercise(db, verb.id, "presente", 1);

    const result = getAcceptedVariants(db, exercise.id);

    expect(result).toEqual([]);
  });

  it("getWrongVariants returns (variant, category) rows for an exercise", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const verb = seedVerb(db);
    const exercise = seedExercise(db, verb.id, "presente", 1);
    db.insert(coachWrongVariants)
      .values({ exerciseId: exercise.id, variant: "parla", category: "wrong_ending" })
      .run();

    const result = getWrongVariants(db, exercise.id);

    expect(result).toEqual([
      expect.objectContaining({ variant: "parla", category: "wrong_ending" }),
    ]);
  });

  it("getWrongVariants returns an empty array when an exercise has no wrong variants", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const verb = seedVerb(db);
    const exercise = seedExercise(db, verb.id, "presente", 1);

    const result = getWrongVariants(db, exercise.id);

    expect(result).toEqual([]);
  });

  it("getExerciseById returns the matching coach_exercises row", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    const verb = seedVerb(db);
    const exercise = seedExercise(db, verb.id, "presente", 1);

    const result = getExerciseById(db, exercise.id);

    expect(result).not.toBeNull();
    expect(result?.id).toBe(exercise.id);
    expect(result?.prompt).toBe(exercise.prompt);
  });

  it("getExerciseById returns null for a stale/tampered exerciseId", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    seedVerb(db);

    const result = getExerciseById(db, 999999);

    expect(result).toBeNull();
  });
});
