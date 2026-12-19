import { PERSONS, type ConjSpec, type Person, type Tense } from "./types";

/**
 * Regular-verb conjugation RULE ENGINE for Italian.
 *
 * Pure (no DB, no React). Given an infinitive and a {mood, tense, person}, it returns the
 * regular form, or `null` for a tense it does not synthesize here (passato prossimo is composed
 * in ./index.ts from an auxiliary + participle). Irregular verbs are handled by stored forms in
 * ./index.ts and ALWAYS override this engine.
 *
 * Ending tables are written in PERSONS order: io, tu, lui/lei, noi, voi, loro.
 */

export type Group = "-are" | "-ere" | "-ire";

export function detectGroup(infinitive: string): Group {
  if (infinitive.endsWith("are")) return "-are";
  if (infinitive.endsWith("ere")) return "-ere";
  return "-ire";
}

type SeamKind = "are" | "ere" | "ire" | "care" | "gare" | "iare";

function seamKind(infinitive: string, group: Group): SeamKind {
  if (group === "-are") {
    if (infinitive.endsWith("care")) return "care";
    if (infinitive.endsWith("gare")) return "gare";
    if (infinitive.endsWith("iare")) return "iare";
    return "are";
  }
  return group === "-ere" ? "ere" : "ire";
}

/** Join a stem and an ending with Italian orthographic fixups (hard c/g, -iare, double-i). */
function seam(base: string, ending: string, kind: SeamKind): string {
  const startsE = ending.startsWith("e");
  const startsI = ending.startsWith("i");
  if ((kind === "care" || kind === "gare") && (startsE || startsI)) {
    // keep the hard sound: cerc + i -> cerchi, pag + iamo -> paghiamo
    return base + "h" + ending;
  }
  if (kind === "iare" && startsI) {
    // avoid doubling the i: mangi + iamo -> mangiamo, studi + i -> studi
    return base.slice(0, -1) + ending;
  }
  if (base.endsWith("i") && startsI) return base + ending.slice(1);
  return base + ending;
}

// ── Ending tables (PERSONS order) ────────────────────────────────────────────
const PRESENTE: Record<"are" | "ere" | "ire" | "isc", string[]> = {
  are: ["o", "i", "a", "iamo", "ate", "ano"],
  ere: ["o", "i", "e", "iamo", "ete", "ono"],
  ire: ["o", "i", "e", "iamo", "ite", "ono"],
  isc: ["isco", "isci", "isce", "iamo", "ite", "iscono"],
};

const IMPERFETTO: Record<"are" | "ere" | "ire", string[]> = {
  are: ["avo", "avi", "ava", "avamo", "avate", "avano"],
  ere: ["evo", "evi", "eva", "evamo", "evate", "evano"],
  ire: ["ivo", "ivi", "iva", "ivamo", "ivate", "ivano"],
};

const PASSATO_REMOTO: Record<"are" | "ere" | "ire", string[]> = {
  are: ["ai", "asti", "ò", "ammo", "aste", "arono"],
  ere: ["ei", "esti", "é", "emmo", "este", "erono"],
  ire: ["ii", "isti", "ì", "immo", "iste", "irono"],
};

const FUTURO_ENDINGS = ["ò", "ai", "à", "emo", "ete", "anno"];
const CONDIZIONALE_ENDINGS = ["ei", "esti", "ebbe", "emmo", "este", "ebbero"];

const CONGIUNTIVO_PRESENTE: Record<"are" | "ere" | "ire" | "isc", string[]> = {
  are: ["i", "i", "i", "iamo", "iate", "ino"],
  ere: ["a", "a", "a", "iamo", "iate", "ano"],
  ire: ["a", "a", "a", "iamo", "iate", "ano"],
  isc: ["isca", "isca", "isca", "iamo", "iate", "iscano"],
};

const CONGIUNTIVO_IMPERFETTO: Record<"are" | "ere" | "ire", string[]> = {
  are: ["assi", "assi", "asse", "assimo", "aste", "assero"],
  ere: ["essi", "essi", "esse", "essimo", "este", "essero"],
  ire: ["issi", "issi", "isse", "issimo", "iste", "issero"],
};

// ── Auxiliaries (irregular, universal) used to build passato prossimo ─────────
export const AUX_PRESENT: Record<"avere" | "essere", string[]> = {
  avere: ["ho", "hai", "ha", "abbiamo", "avete", "hanno"],
  essere: ["sono", "sei", "è", "siamo", "siete", "sono"],
};

/** Regular past participle: -are -> -ato, -ere -> -uto, -ire -> -ito. */
export function regularParticiple(infinitive: string): string {
  const group = detectGroup(infinitive);
  const stem = infinitive.slice(0, -3);
  return stem + (group === "-are" ? "ato" : group === "-ere" ? "uto" : "ito");
}

/**
 * Agree a (masculine-singular) participle with the subject when the auxiliary is `essere`.
 * The game assumes a masculine subject: singular keeps -o, plural becomes -i.
 */
export function agreeParticiple(
  participle: string,
  person: Person,
  aux: "avere" | "essere"
): string {
  if (aux !== "essere") return participle; // avere: invariable here
  const plural = person === "1p" || person === "2p" || person === "3p";
  if (plural && participle.endsWith("o")) return participle.slice(0, -1) + "i";
  return participle;
}

function personIndex(person: Person): number {
  return PERSONS.indexOf(person);
}

function futureStem(infinitive: string, group: Group): string {
  const base = infinitive.slice(0, -3);
  if (group === "-ere") return base + "er";
  if (group === "-ire") return base + "ir";
  // -are: the characteristic a becomes e; keep hard c/g; drop -iare's i
  if (infinitive.endsWith("care") || infinitive.endsWith("gare")) {
    return base + "her";
  }
  if (infinitive.endsWith("iare")) return base.slice(0, -1) + "er";
  return base + "er";
}

/**
 * Conjugate a REGULAR verb. Returns the form string, or `null` for passato_prossimo
 * (composed elsewhere) or an unsupported combination.
 */
export function conjugateRegular(
  infinitive: string,
  spec: ConjSpec,
  opts: { isc?: boolean } = {}
): string | null {
  const group = detectGroup(infinitive);
  const kind = seamKind(infinitive, group);
  const g3 = group === "-are" ? "are" : group === "-ere" ? "ere" : "ire";
  const i = personIndex(spec.person);
  const stem = infinitive.slice(0, -3);
  const t: Tense = spec.tense;

  if (spec.mood === "indicativo") {
    switch (t) {
      case "presente": {
        const table = opts.isc && group === "-ire" ? PRESENTE.isc : PRESENTE[g3];
        return seam(stem, table[i], kind);
      }
      case "imperfetto":
        return seam(stem, IMPERFETTO[g3][i], kind);
      case "passato_remoto":
        return seam(stem, PASSATO_REMOTO[g3][i], kind);
      case "futuro_semplice":
        return futureStem(infinitive, group) + FUTURO_ENDINGS[i];
      case "passato_prossimo":
        return null; // composed in ./index.ts
      default:
        return null;
    }
  }

  if (spec.mood === "condizionale" && t === "condizionale_presente") {
    return futureStem(infinitive, group) + CONDIZIONALE_ENDINGS[i];
  }

  if (spec.mood === "congiuntivo") {
    if (t === "congiuntivo_presente") {
      const table =
        opts.isc && group === "-ire"
          ? CONGIUNTIVO_PRESENTE.isc
          : CONGIUNTIVO_PRESENTE[g3];
      return seam(stem, table[i], kind);
    }
    if (t === "congiuntivo_imperfetto") {
      return seam(stem, CONGIUNTIVO_IMPERFETTO[g3][i], kind);
    }
  }

  return null;
}
