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
  verbs,
} from "@/db/schema";
import { IRREGULARS, REGULARS } from "./verb-dataset";
import { COACH_CONTENT, seedCoachContent } from "./coach-content-dataset";

/**
 * T13 — minimal v1 coach content across all 8 tenses (coach-content-dataset.ts + seed.ts).
 */

const STARTER_CATEGORIES = [
  "wrong_ending",
  "wrong_stem_irregular",
  "wrong_auxiliary_agreement",
  "typo",
];

const ALL_TENSES = [
  "presente",
  "imperfetto",
  "passato_remoto",
  "futuro_semplice",
  "passato_prossimo",
  "condizionale_presente",
  "congiuntivo_presente",
  "congiuntivo_imperfetto",
];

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

/** Seed the real verb dictionary (coach-content-dataset.ts's rows reference these infinitives). */
function seedVerbs(db: ReturnType<typeof freshDb>["db"]) {
  let rank = 1;
  for (const v of IRREGULARS) {
    db.insert(verbs)
      .values({
        infinitive: v.infinitive,
        english: v.english,
        russian: v.russian,
        group: v.group,
        isIrregular: true,
        isReflexive: v.isReflexive ?? false,
        isc: false,
        aux: v.aux,
        frequencyRank: rank++,
      })
      .run();
  }
  for (const v of REGULARS) {
    db.insert(verbs)
      .values({
        infinitive: v.infinitive,
        english: v.english,
        russian: v.russian,
        group: v.group,
        isIrregular: false,
        isReflexive: v.isReflexive ?? false,
        isc: v.isc ?? false,
        aux: v.aux ?? "avere",
        frequencyRank: rank++,
      })
      .run();
  }
}

describe("coach-content-dataset (T13 — seed minimal v1 coach content across all 8 tenses)", () => {
  it("COACH_CONTENT has at least one single_word and one full_sentence exercise per tense", () => {
    for (const tense of ALL_TENSES) {
      const entries = COACH_CONTENT.filter((e) => e.tense === tense);
      expect(entries.some((e) => e.type === "single_word")).toBe(true);
      expect(entries.some((e) => e.type === "full_sentence")).toBe(true);
    }
  });

  it("every COACH_CONTENT entry has >=1 accepted variant and >=2 wrong variants", () => {
    for (const entry of COACH_CONTENT) {
      expect(entry.acceptedVariants.length).toBeGreaterThanOrEqual(1);
      expect(entry.wrongVariants.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("wrong-variant categories across the dataset cover at least 2 distinct starter categories", () => {
    const categories = new Set(
      COACH_CONTENT.flatMap((e) => e.wrongVariants.map((w) => w.category))
    );
    expect(categories.size).toBeGreaterThanOrEqual(2);
  });

  it("every wrong-variant category is one of the four starter categories (no typos in the strings)", () => {
    for (const entry of COACH_CONTENT) {
      for (const w of entry.wrongVariants) {
        expect(STARTER_CATEGORIES).toContain(w.category);
      }
    }
  });

  it("the passato_prossimo full_sentence exercise's wrong variants include an auxiliary or participle-agreement error", () => {
    const entry = COACH_CONTENT.find(
      (e) => e.tense === "passato_prossimo" && e.type === "full_sentence"
    );
    expect(entry).toBeDefined();
    expect(
      entry!.wrongVariants.some((w) => w.category === "wrong_auxiliary_agreement")
    ).toBe(true);
  });

  it("seedCoachContent inserts coach_exercises + accepted/wrong variant rows for all 8 tenses", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    seedVerbs(db);

    seedCoachContent(db);

    const exerciseRows = db.select().from(coachExercises).all();
    expect(exerciseRows.length).toBe(COACH_CONTENT.length);

    const tensesSeeded = new Set(exerciseRows.map((r) => r.tense));
    for (const tense of ALL_TENSES) {
      expect(tensesSeeded.has(tense)).toBe(true);
    }

    const acceptedRows = db.select().from(coachAcceptedVariants).all();
    const wrongRows = db.select().from(coachWrongVariants).all();
    expect(acceptedRows.length).toBeGreaterThanOrEqual(COACH_CONTENT.length);
    expect(wrongRows.length).toBeGreaterThanOrEqual(COACH_CONTENT.length * 2);

    // Every exercise's accepted/wrong variants are tied to that exercise's own id.
    for (const row of exerciseRows) {
      const source = COACH_CONTENT.find(
        (e) => e.tense === row.tense && e.order === row.order
      );
      expect(source).toBeDefined();
      const accepted = acceptedRows.filter((r) => r.exerciseId === row.id);
      const wrong = wrongRows.filter((r) => r.exerciseId === row.id);
      expect(accepted.map((r) => r.variant).sort()).toEqual(
        [...source!.acceptedVariants].sort()
      );
      expect(wrong.length).toBe(source!.wrongVariants.length);
    }
  });

  it("running seedCoachContent a second time against the same DB does not insert duplicate rows (idempotency)", () => {
    const { sqlite, db } = freshDb();
    openDbs.push(sqlite);
    seedVerbs(db);

    seedCoachContent(db);
    const firstCount = db.select().from(coachExercises).all().length;

    seedCoachContent(db);
    const secondCount = db.select().from(coachExercises).all().length;

    expect(secondCount).toBe(firstCount);
  });
});
