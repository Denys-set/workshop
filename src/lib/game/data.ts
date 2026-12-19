import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  conjugations,
  gameLevels,
  userProgress,
  verbs,
  type GameLevel,
} from "@/db/schema";
import type { StoredForm } from "@/lib/conjugation";
import type { VerbEntry } from "./question";
import { itemKey } from "./sampler";
import type { SrsState } from "./srs";

/** Load every verb with its stored (irregular) forms — a single pair of queries. */
export function loadVerbEntries(): VerbEntry[] {
  const allVerbs = db.select().from(verbs).all();
  const allConj = db.select().from(conjugations).all();

  const byVerb = new Map<number, StoredForm[]>();
  for (const c of allConj) {
    const arr = byVerb.get(c.verbId) ?? [];
    arr.push({ mood: c.mood, tense: c.tense, person: c.person, form: c.form });
    byVerb.set(c.verbId, arr);
  }

  return allVerbs.map((v) => ({
    verb: {
      id: v.id,
      english: v.english,
      russian: v.russian,
      infinitive: v.infinitive,
      group: v.group,
      isIrregular: v.isIrregular,
      isc: v.isc,
      aux: v.aux,
    },
    stored: byVerb.get(v.id) ?? [],
  }));
}

/** A lookup of one verb entry by id (for grading a single answer). */
export function entryById(entries: VerbEntry[]): Map<number, VerbEntry> {
  return new Map(entries.map((e) => [e.verb.id, e]));
}

export function loadProgressMap(userId: number): Map<string, SrsState> {
  const rows = db.select().from(userProgress).where(eq(userProgress.userId, userId)).all();
  const map = new Map<string, SrsState>();
  for (const r of rows) {
    map.set(itemKey(r.verbId, r.tense, r.person), {
      mastery: r.mastery,
      ease: r.ease,
      intervalDays: r.intervalDays,
      nextReviewAt: r.nextReviewAt,
      correctCount: r.correctCount,
      wrongCount: r.wrongCount,
    });
  }
  return map;
}

export function getLevel(id: number): GameLevel | undefined {
  return db.select().from(gameLevels).where(eq(gameLevels.id, id)).get();
}

export function getAllLevels(): GameLevel[] {
  return db.select().from(gameLevels).orderBy(gameLevels.order).all();
}
