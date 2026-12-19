import { describe, expect, it } from "vitest";
import { conjugateVerb, type ConjugatableVerb } from "@/lib/conjugation";
import { PERSONS, type ConjSpec, type Mood, type Tense } from "@/lib/conjugation/types";
import { buildPool } from "./sampler";
import type { VerbEntry } from "./question";
import {
  IRREGULARS,
  materializeIrregular,
  REGULARS,
  type IrregularSeed,
  type RegularSeed,
} from "./verb-dataset";

// Every tense a hard level can ask about.
const ALL_TENSES: { mood: Mood; tense: Tense }[] = [
  { mood: "indicativo", tense: "presente" },
  { mood: "indicativo", tense: "imperfetto" },
  { mood: "indicativo", tense: "passato_remoto" },
  { mood: "indicativo", tense: "futuro_semplice" },
  { mood: "indicativo", tense: "passato_prossimo" },
  { mood: "condizionale", tense: "condizionale_presente" },
  { mood: "congiuntivo", tense: "congiuntivo_presente" },
  { mood: "congiuntivo", tense: "congiuntivo_imperfetto" },
];

function regVerb(r: RegularSeed): ConjugatableVerb {
  return { infinitive: r.infinitive, group: r.group, isIrregular: false, isc: r.isc ?? false, aux: r.aux ?? "avere" };
}
function irrVerb(v: IrregularSeed): ConjugatableVerb {
  return { infinitive: v.infinitive, group: v.group, isIrregular: true, isc: false, aux: v.aux };
}
const find = (inf: string) => IRREGULARS.find((v) => v.infinitive === inf)!;
function conj(inf: string, spec: ConjSpec): string | null {
  const v = find(inf);
  return conjugateVerb(irrVerb(v), spec, materializeIrregular(v));
}

describe("every verb conjugates in every tense (no gaps on hard levels)", () => {
  it("regular verbs: all tenses, all persons", () => {
    const gaps: string[] = [];
    for (const r of REGULARS) {
      for (const { mood, tense } of ALL_TENSES) {
        for (const person of PERSONS) {
          if (conjugateVerb(regVerb(r), { mood, tense, person }, []) == null) {
            gaps.push(`${r.infinitive} ${tense} ${person}`);
          }
        }
      }
    }
    expect(gaps).toEqual([]);
  });

  it("irregular verbs: all tenses, all persons (materialized)", () => {
    const gaps: string[] = [];
    for (const v of IRREGULARS) {
      const stored = materializeIrregular(v);
      for (const { mood, tense } of ALL_TENSES) {
        for (const person of PERSONS) {
          if (conjugateVerb(irrVerb(v), { mood, tense, person }, stored) == null) {
            gaps.push(`${v.infinitive} ${tense} ${person}`);
          }
        }
      }
    }
    expect(gaps).toEqual([]);
  });
});

describe("irregular forms are correct across tenses", () => {
  it("essere", () => {
    expect(conj("essere", { mood: "indicativo", tense: "imperfetto", person: "1s" })).toBe("ero");
    expect(conj("essere", { mood: "indicativo", tense: "passato_remoto", person: "1s" })).toBe("fui");
    expect(conj("essere", { mood: "congiuntivo", tense: "congiuntivo_presente", person: "1s" })).toBe("sia");
    expect(conj("essere", { mood: "condizionale", tense: "condizionale_presente", person: "1s" })).toBe("sarei");
    expect(conj("essere", { mood: "indicativo", tense: "passato_prossimo", person: "1s" })).toBe("sono stato");
  });
  it("avere (regular imperfetto materialized, irregular elsewhere)", () => {
    expect(conj("avere", { mood: "indicativo", tense: "imperfetto", person: "1s" })).toBe("avevo");
    expect(conj("avere", { mood: "indicativo", tense: "passato_remoto", person: "1s" })).toBe("ebbi");
    expect(conj("avere", { mood: "condizionale", tense: "condizionale_presente", person: "1s" })).toBe("avrei");
    expect(conj("avere", { mood: "indicativo", tense: "passato_prossimo", person: "2s" })).toBe("hai avuto");
  });
  it("fare / dire / bere (irregular imperfetto + passato remoto)", () => {
    expect(conj("fare", { mood: "indicativo", tense: "passato_remoto", person: "1s" })).toBe("feci");
    expect(conj("fare", { mood: "indicativo", tense: "futuro_semplice", person: "1s" })).toBe("farò");
    expect(conj("dire", { mood: "indicativo", tense: "imperfetto", person: "1s" })).toBe("dicevo");
    expect(conj("bere", { mood: "indicativo", tense: "imperfetto", person: "1s" })).toBe("bevevo");
    expect(conj("bere", { mood: "indicativo", tense: "passato_remoto", person: "1s" })).toBe("bevvi");
  });
  it("andare (regular imperfetto/passato remoto, irregular presente/cong/future)", () => {
    expect(conj("andare", { mood: "indicativo", tense: "imperfetto", person: "1s" })).toBe("andavo");
    expect(conj("andare", { mood: "indicativo", tense: "passato_remoto", person: "1s" })).toBe("andai");
    expect(conj("andare", { mood: "congiuntivo", tense: "congiuntivo_presente", person: "1s" })).toBe("vada");
    expect(conj("andare", { mood: "condizionale", tense: "condizionale_presente", person: "1s" })).toBe("andrei");
    expect(conj("andare", { mood: "indicativo", tense: "passato_prossimo", person: "3p" })).toBe("sono andati");
  });
  it("stare / dare / venire / sapere / volere passato remoto", () => {
    expect(conj("stare", { mood: "indicativo", tense: "passato_remoto", person: "1s" })).toBe("stetti");
    expect(conj("dare", { mood: "indicativo", tense: "passato_remoto", person: "1s" })).toBe("diedi");
    expect(conj("venire", { mood: "indicativo", tense: "passato_remoto", person: "1s" })).toBe("venni");
    expect(conj("sapere", { mood: "indicativo", tense: "passato_remoto", person: "1s" })).toBe("seppi");
    expect(conj("volere", { mood: "condizionale", tense: "condizionale_presente", person: "1s" })).toBe("vorrei");
  });
});

describe("BOSS level draws all verbs and all tenses", () => {
  const entries: VerbEntry[] = [
    ...REGULARS.map((r) => ({
      verb: { id: 0, english: r.english, infinitive: r.infinitive, group: r.group, isIrregular: false, isc: r.isc ?? false, aux: r.aux ?? "avere" },
      stored: [],
    })),
    ...IRREGULARS.map((v, i) => ({
      verb: { id: 1000 + i, english: v.english, infinitive: v.infinitive, group: v.group, isIrregular: true, isc: false, aux: v.aux },
      stored: materializeIrregular(v),
    })),
  ].map((e, i) => ({ ...e, verb: { ...e.verb, id: i + 1 } }));

  it("spans every tense and includes irregulars", () => {
    const pool = buildPool(
      entries,
      { mood: "indicativo", tense: "mixed", verbGroup: "mixed" },
      new Map(),
      { now: new Date(), count: 400, rng: () => 0.5 }
    );
    const tenses = new Set(pool.map((i) => i.tense));
    expect(tenses.size).toBe(8); // all 8 tenses appear
    expect(pool.some((i) => i.entry.verb.isIrregular)).toBe(true);
    expect(pool.some((i) => !i.entry.verb.isIrregular)).toBe(true);
  });
});
