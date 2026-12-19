import { sql } from "drizzle-orm";
import { db } from "./index";
import { conjugations, gameLevels, verbs } from "./schema";
import {
  IRREGULARS,
  LEVELS,
  materializeIrregular,
  REGULARS,
} from "../lib/game/verb-dataset";
import { COACH_CONTENT, seedCoachContent } from "../lib/game/coach-content-dataset";

function seed() {
  const existingVerbs = db.select({ c: sql<number>`count(*)` }).from(verbs).get();
  if ((existingVerbs?.c ?? 0) === 0) {
    let rank = 1;

    // Irregulars first (they're the most frequent words).
    for (const v of IRREGULARS) {
      db.insert(verbs).values({
        infinitive: v.infinitive, english: v.english, russian: v.russian, group: v.group,
        isIrregular: true, isReflexive: v.isReflexive ?? false, isc: false,
        aux: v.aux, frequencyRank: rank++,
      }).run();
    }
    for (const v of REGULARS) {
      db.insert(verbs).values({
        infinitive: v.infinitive, english: v.english, russian: v.russian, group: v.group,
        isIrregular: false, isReflexive: v.isReflexive ?? false, isc: v.isc ?? false,
        aux: v.aux ?? "avere", frequencyRank: rank++,
      }).run();
    }

    const idByInfinitive = new Map(
      db.select({ id: verbs.id, infinitive: verbs.infinitive }).from(verbs).all()
        .map((r) => [r.infinitive, r.id] as const)
    );

    // Materialize every tense for each irregular verb.
    for (const v of IRREGULARS) {
      const verbId = idByInfinitive.get(v.infinitive)!;
      const rows = materializeIrregular(v).map((f) => ({ verbId, ...f }));
      db.insert(conjugations).values(rows).run();
    }

    console.log(`✓ Seeded ${IRREGULARS.length + REGULARS.length} verbs (${IRREGULARS.length} irregular, fully tensed)`);
  } else {
    console.log(`• Verbs already seeded (${existingVerbs?.c}), skipping`);
  }

  const existingLevels = db.select({ c: sql<number>`count(*)` }).from(gameLevels).get();
  if ((existingLevels?.c ?? 0) === 0) {
    db.insert(gameLevels).values(LEVELS).run();
    console.log(`✓ Seeded ${LEVELS.length} levels`);
  } else {
    console.log(`• Levels already seeded (${existingLevels?.c}), skipping`);
  }

  // Minimal v1 coach content across all 8 tenses (T13) — guarded the same count(*) === 0 way
  // as verbs/gameLevels above: inserts coach_exercises rows then, per inserted exercise's id,
  // its coach_accepted_variants / coach_wrong_variants rows.
  const coachResult = seedCoachContent(db);
  if (coachResult.inserted > 0) {
    const tenseCount = new Set(COACH_CONTENT.map((e) => e.tense)).size;
    console.log(`✓ Seeded ${coachResult.inserted} coach exercises across ${tenseCount} tenses`);
  } else {
    console.log(`• Coach content already seeded, skipping`);
  }
}

seed();
