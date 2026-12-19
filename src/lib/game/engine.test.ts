import { describe, expect, it } from "vitest";
import type { ConjugatableVerb, StoredForm } from "@/lib/conjugation";
import { gradeAnswer, normalizeAnswer } from "./answer";
import { generateQuestion, type VerbEntry } from "./question";
import { buildPool, itemKey } from "./sampler";
import { scoreRun } from "./scoring";
import { isDue, NEW_ITEM, updateSrs } from "./srs";

// ── test fixtures ─────────────────────────────────────────────────────────────
const parlare: VerbEntry = {
  verb: { id: 1, english: "to speak", infinitive: "parlare", group: "-are", isIrregular: false, isc: false, aux: "avere" },
  stored: [],
};
const credere: VerbEntry = {
  verb: { id: 2, english: "to believe", infinitive: "credere", group: "-ere", isIrregular: false, isc: false, aux: "avere" },
  stored: [],
};
const andare: VerbEntry = {
  verb: { id: 3, english: "to go", infinitive: "andare", group: "-are", isIrregular: true, isc: false, aux: "essere" },
  stored: [
    ...(["vado", "vai", "va", "andiamo", "andate", "vanno"] as const).map((form, i) => ({
      mood: "indicativo", tense: "presente", person: ["1s", "2s", "3s", "1p", "2p", "3p"][i], form,
    })) as StoredForm[],
    { mood: "participio", tense: "passato", person: "ms", form: "andato" },
  ],
};

// deterministic RNG for reproducible shuffles
function seededRng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

describe("answer normalization + grading", () => {
  it("is accent-insensitive by default", () => {
    expect(normalizeAnswer("parlò")).toBe("parlo");
    expect(gradeAnswer("parlò", "parlo").correct).toBe(true);
  });
  it("flags accentPerfect correctly", () => {
    expect(gradeAnswer("parlò", "parlo").accentPerfect).toBe(false);
    expect(gradeAnswer("parlò", "parlò").accentPerfect).toBe(true);
  });
  it("strict mode requires accents", () => {
    expect(gradeAnswer("parlò", "parlo", { strict: true }).correct).toBe(false);
    expect(gradeAnswer("parlò", "parlò", { strict: true }).correct).toBe(true);
  });
  it("rejects a wrong form", () => {
    expect(gradeAnswer("parlo", "parli").correct).toBe(false);
  });
  it("tolerates spacing/case in multi-word answers", () => {
    expect(gradeAnswer("ho parlato", "  Ho   parlato ").correct).toBe(true);
  });
});

describe("SRS scheduler", () => {
  const now = new Date("2026-01-01T12:00:00Z");
  it("new items are due", () => {
    expect(isDue(NEW_ITEM, now)).toBe(true);
  });
  it("correct answers grow mastery and interval", () => {
    const a = updateSrs(NEW_ITEM, true, now);
    expect(a.mastery).toBe(1);
    expect(a.intervalDays).toBeGreaterThanOrEqual(1);
    const b = updateSrs(a, true, now);
    const c = updateSrs(b, true, now);
    expect(c.mastery).toBe(3);
    expect(c.intervalDays).toBeGreaterThan(a.intervalDays);
    expect(isDue(c, now)).toBe(false); // scheduled into the future
  });
  it("wrong answers reset mastery and schedule a near-term review", () => {
    const good = updateSrs(updateSrs(updateSrs(NEW_ITEM, true, now), true, now), true, now);
    const bad = updateSrs(good, false, now);
    expect(bad.mastery).toBe(0);
    expect(bad.wrongCount).toBe(1);
    expect(bad.intervalDays).toBe(0);
    // due again within the hour, long before the previously scheduled review
    expect(new Date(bad.nextReviewAt!).getTime() - now.getTime()).toBeLessThan(60 * 60 * 1000);
  });
});

describe("scoring", () => {
  it("all correct → 3 stars, combo builds, survives", () => {
    const r = scoreRun(Array(10).fill({ correct: true }));
    expect(r.accuracy).toBe(1);
    expect(r.stars).toBe(3);
    expect(r.maxCombo).toBe(10);
    expect(r.survived).toBe(true);
    expect(r.score).toBeGreaterThan(100); // combo multiplier pushes it above flat 10x10
  });
  it("five wrong answers end the run (hearts to 0)", () => {
    const r = scoreRun(Array(8).fill({ correct: false }));
    expect(r.hearts).toBe(0);
    expect(r.survived).toBe(false);
  });
  it("combo resets on a wrong answer", () => {
    const r = scoreRun([
      { correct: true }, { correct: true }, { correct: false }, { correct: true },
    ]);
    expect(r.maxCombo).toBe(2);
  });
});

describe("question generation", () => {
  const rng = seededRng(42);
  it("builds a free-type question", () => {
    const q = generateQuestion({ entry: parlare, mood: "indicativo", tense: "presente", person: "1s" }, "type", rng)!;
    expect(q.expected).toBe("parlo");
    expect(q.kind).toBe("type");
    expect(q.prompt).toContain("parlare");
  });
  it("multiple choice includes the correct answer among 4 options, no dupes", () => {
    const q = generateQuestion({ entry: andare, mood: "indicativo", tense: "presente", person: "1s" }, "multiple_choice", rng)!;
    expect(q.options).toContain("vado");
    expect(q.options!.length).toBe(4);
    expect(new Set(q.options).size).toBe(4);
  });
  it("includes a regularized distractor for an irregular verb (common mistake)", () => {
    // andare presente io: regularized would be 'ando' — a plausible learner error
    const q = generateQuestion({ entry: andare, mood: "indicativo", tense: "presente", person: "1s" }, "multiple_choice", rng)!;
    expect(q.options).toContain("ando");
  });
  it("fill_blank puts a gap in a sentence", () => {
    const q = generateQuestion({ entry: credere, mood: "indicativo", tense: "presente", person: "3s" }, "fill_blank", rng)!;
    expect(q.prompt).toContain("___");
    expect(q.expected).toBe("crede");
  });
});

describe("adaptive sampler", () => {
  const entries = [parlare, credere, andare];
  const now = new Date("2026-01-01T12:00:00Z");

  it("level 1 (-are) only serves regular -are verbs, never a wrong-answer combo", () => {
    const pool = buildPool(
      entries,
      { mood: "indicativo", tense: "presente", verbGroup: "-are" },
      new Map(),
      { now, count: 10, rng: seededRng(1) }
    );
    // only parlare is a regular -are verb here → 6 persons = 6 items max
    expect(pool.length).toBe(6);
    expect(pool.every((i) => i.entry.verb.infinitive === "parlare")).toBe(true);
    expect(new Set(pool.map((i) => i.person)).size).toBe(6); // all persons covered
  });

  it("skips irregular+imperfetto (not reliably conjugable)", () => {
    const pool = buildPool(
      [andare],
      { mood: "indicativo", tense: "imperfetto", verbGroup: "irregular" },
      new Map(),
      { now, count: 10, rng: seededRng(1) }
    );
    expect(pool.length).toBe(0); // andare imperfetto isn't stored → correctly excluded
  });

  it("includes due items and favors them early", () => {
    // mark one specific item as overdue
    const progress = new Map([
      [itemKey(credere.verb.id, "presente", "2s"), {
        mastery: 2, ease: 2.5, intervalDays: 1,
        nextReviewAt: new Date("2025-12-01T00:00:00Z").toISOString(),
        correctCount: 2, wrongCount: 0,
      }],
    ]);
    const pool = buildPool(
      [credere],
      { mood: "indicativo", tense: "presente", verbGroup: "regular_ere_ire" },
      progress,
      { now, count: 6, rng: seededRng(5) }
    );
    // The due item is present and appears in the first half (weighted toward review),
    // but ordering is randomized run-to-run so it need not be strictly first.
    const pos = pool.findIndex((i) => i.person === "2s");
    expect(pos).toBeGreaterThanOrEqual(0);
    expect(pos).toBeLessThan(3);
  });

  it("produces different orders across runs (variety)", () => {
    const entriesAre = [parlare];
    const key = (p: ReturnType<typeof buildPool>) => p.map((i) => i.person).join(",");
    const runA = buildPool(entriesAre, { mood: "indicativo", tense: "presente", verbGroup: "-are" }, new Map(), { now, count: 6, rng: seededRng(1) });
    const runB = buildPool(entriesAre, { mood: "indicativo", tense: "presente", verbGroup: "-are" }, new Map(), { now, count: 6, rng: seededRng(2) });
    expect(key(runA)).not.toBe(key(runB));
  });
});
