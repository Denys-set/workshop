import {
  AUX_PRESENT,
  agreeParticiple,
  conjugateRegular,
  regularParticiple,
} from "./rules";
import { PERSONS, type ConjSpec } from "./types";

export * from "./types";
export { conjugateRegular, regularParticiple } from "./rules";

/** Minimal verb shape the engine needs — keeps this module usable without the DB types. */
export interface ConjugatableVerb {
  infinitive: string;
  group: string;
  isIrregular: boolean;
  isc: boolean;
  aux: string; // "avere" | "essere"
}

export interface StoredForm {
  mood: string;
  tense: string;
  person: string;
  form: string;
}

const PARTICIPLE_KEY = "participio|passato|ms";

function key(mood: string, tense: string, person: string): string {
  return `${mood}|${tense}|${person}`;
}

/**
 * Conjugate ANY verb for a given {mood, tense, person}.
 *
 * - Irregular verbs use their stored forms and ALWAYS override the rule engine.
 * - Passato prossimo is composed from the auxiliary's present + the (possibly irregular)
 *   past participle, with masculine agreement when the auxiliary is `essere`.
 * - Returns `null` when no trustworthy form can be produced (e.g. an irregular verb in a tense
 *   we did not store) — callers must skip such combinations rather than show a wrong answer.
 */
export function conjugateVerb(
  verb: ConjugatableVerb,
  spec: ConjSpec,
  stored: StoredForm[] = []
): string | null {
  const map = new Map<string, string>();
  for (const f of stored) map.set(key(f.mood, f.tense, f.person), f.form);

  if (spec.tense === "passato_prossimo") {
    const aux = verb.aux === "essere" ? "essere" : "avere";
    const participle =
      map.get(PARTICIPLE_KEY) ?? regularParticiple(verb.infinitive);
    const auxForm = AUX_PRESENT[aux][PERSONS.indexOf(spec.person)];
    return `${auxForm} ${agreeParticiple(participle, spec.person, aux)}`;
  }

  if (verb.isIrregular) {
    return map.get(key(spec.mood, spec.tense, spec.person)) ?? null;
  }

  return conjugateRegular(verb.infinitive, spec, { isc: verb.isc });
}

/** True when the engine can produce a trustworthy form for this verb + spec. */
export function canConjugate(
  verb: ConjugatableVerb,
  spec: ConjSpec,
  stored: StoredForm[] = []
): boolean {
  return conjugateVerb(verb, spec, stored) !== null;
}
