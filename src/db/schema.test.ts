import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { eq, getTableColumns, getTableName } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, describe, expect, it } from "vitest";
import {
  coachAcceptedVariants,
  coachExercises,
  coachWrongVariants,
  verbs,
  type CoachAcceptedVariant,
  type CoachExercise,
  type CoachWrongVariant,
} from "./schema";

function freshDb() {
  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite);
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  return { sqlite, db };
}

function tableNames(sqlite: Database.Database): string[] {
  return (sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{
    name: string;
  }>).map((r) => r.name);
}

function indexNames(sqlite: Database.Database): string[] {
  return (sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'index'").all() as Array<{
    name: string;
  }>).map((r) => r.name);
}

let openDbs: Database.Database[] = [];

afterEach(() => {
  for (const sqlite of openDbs) sqlite.close();
  openDbs = [];
});

describe("coach_* tables (T1 — schema + migrations)", () => {
  it("the promoted migration creates coach_exercises, coach_accepted_variants, coach_wrong_variants plus the four indexes", () => {
    const { sqlite } = freshDb();
    openDbs.push(sqlite);

    expect(tableNames(sqlite)).toEqual(
      expect.arrayContaining([
        "coach_exercises",
        "coach_accepted_variants",
        "coach_wrong_variants",
      ])
    );
    expect(indexNames(sqlite)).toEqual(
      expect.arrayContaining([
        "coach_exercises_tense_order_idx",
        "coach_exercises_verb_id_idx",
        "coach_accepted_variants_exercise_id_idx",
        "coach_wrong_variants_exercise_id_idx",
      ])
    );
  });

  it("schema.ts table objects expose the data-model columns at runtime, under the right sqlite table names", () => {
    expect(getTableName(coachExercises)).toBe("coach_exercises");
    expect(Object.keys(getTableColumns(coachExercises)).sort()).toEqual(
      ["id", "order", "person", "prompt", "tense", "type", "verbId"].sort()
    );

    expect(getTableName(coachAcceptedVariants)).toBe("coach_accepted_variants");
    expect(Object.keys(getTableColumns(coachAcceptedVariants)).sort()).toEqual(
      ["exerciseId", "id", "variant"].sort()
    );

    expect(getTableName(coachWrongVariants)).toBe("coach_wrong_variants");
    expect(Object.keys(getTableColumns(coachWrongVariants)).sort()).toEqual(
      ["category", "exerciseId", "id", "variant"].sort()
    );
  });

  it("$inferSelect types line up with the runtime columns (compile-time check, exercised at runtime too)", () => {
    const exercise: CoachExercise = {
      id: 1,
      tense: "presente",
      verbId: 1,
      person: "1s",
      type: "single_word",
      prompt: "io ___ (parlare)",
      order: 1,
    };
    const accepted: CoachAcceptedVariant = {
      id: 1,
      exerciseId: exercise.id,
      variant: "parlo",
    };
    const wrong: CoachWrongVariant = {
      id: 1,
      exerciseId: exercise.id,
      variant: "parla",
      category: "wrong_ending",
    };

    // every field must round-trip through the real runtime columns, not just the type alias
    const exerciseColumns = Object.keys(getTableColumns(coachExercises));
    for (const key of Object.keys(exercise)) {
      expect(exerciseColumns).toContain(key);
    }
    expect(exercise.type).toBe("single_word");
    expect(accepted.exerciseId).toBe(1);
    expect(wrong.category).toBe("wrong_ending");
  });

  it("cascades delete from verbs -> coach_exercises -> coach_accepted_variants / coach_wrong_variants", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);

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

    db.insert(coachAcceptedVariants)
      .values({ exerciseId: exercise.id, variant: "parlo" })
      .run();
    db.insert(coachWrongVariants)
      .values({ exerciseId: exercise.id, variant: "parla", category: "wrong_ending" })
      .run();

    db.delete(verbs).where(eq(verbs.id, verb.id)).run();

    expect(
      db.select().from(coachExercises).all().length
    ).toBe(0);
    expect(
      db.select().from(coachAcceptedVariants).all().length
    ).toBe(0);
    expect(
      db.select().from(coachWrongVariants).all().length
    ).toBe(0);
  });

  it("reverting the staged down migrations drops all three tables and their indexes cleanly, after the up migration actually created them", () => {
    const { sqlite } = freshDb();
    openDbs.push(sqlite);

    // Guard: the revert is only meaningful if the up migration really created the tables first —
    // otherwise "they're gone after down" would be true for the wrong reason.
    const created = [
      "coach_exercises",
      "coach_accepted_variants",
      "coach_wrong_variants",
    ];
    expect(tableNames(sqlite)).toEqual(expect.arrayContaining(created));

    const downDir = path.join(
      process.cwd(),
      "docs/features/grammar-tutor/migrations"
    );
    const downFiles = [
      "03_create_coach_wrong_variants.down.sql",
      "02_create_coach_accepted_variants.down.sql",
      "01_create_coach_exercises.down.sql",
    ];
    for (const file of downFiles) {
      const sqlText = fs.readFileSync(path.join(downDir, file), "utf-8");
      sqlite.exec(sqlText.replace(/--> statement-breakpoint/g, ""));
    }

    expect(tableNames(sqlite)).not.toEqual(expect.arrayContaining(created));
    expect(indexNames(sqlite)).not.toEqual(
      expect.arrayContaining([
        "coach_exercises_tense_order_idx",
        "coach_exercises_verb_id_idx",
        "coach_accepted_variants_exercise_id_idx",
        "coach_wrong_variants_exercise_id_idx",
      ])
    );
  });
});
