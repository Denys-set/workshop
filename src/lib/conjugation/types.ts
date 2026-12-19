export const PERSONS = ["1s", "2s", "3s", "1p", "2p", "3p"] as const;
export type Person = (typeof PERSONS)[number];

/** Subject pronouns, indexed parallel to PERSONS. */
export const PRONOUNS: Record<Person, string> = {
  "1s": "io",
  "2s": "tu",
  "3s": "lui/lei",
  "1p": "noi",
  "2p": "voi",
  "3p": "loro",
};

export type Mood = "indicativo" | "condizionale" | "congiuntivo";

/** A tense is identified by its string key; combinations are validated by the engine. */
export type Tense =
  | "presente"
  | "imperfetto"
  | "passato_remoto"
  | "futuro_semplice"
  | "passato_prossimo"
  | "condizionale_presente"
  | "congiuntivo_presente"
  | "congiuntivo_imperfetto";

export interface ConjSpec {
  mood: Mood;
  tense: Tense;
  person: Person;
}

/** The grammatical mood a tense belongs to. */
export function moodForTense(tense: Tense): Mood {
  if (tense === "condizionale_presente") return "condizionale";
  if (tense === "congiuntivo_presente" || tense === "congiuntivo_imperfetto") return "congiuntivo";
  return "indicativo";
}

/** Human-friendly tense labels for the UI. */
export const TENSE_LABELS: Record<Tense, string> = {
  presente: "Presente",
  imperfetto: "Imperfetto",
  passato_remoto: "Passato remoto",
  futuro_semplice: "Futuro semplice",
  passato_prossimo: "Passato prossimo",
  condizionale_presente: "Condizionale presente",
  congiuntivo_presente: "Congiuntivo presente",
  congiuntivo_imperfetto: "Congiuntivo imperfetto",
};
