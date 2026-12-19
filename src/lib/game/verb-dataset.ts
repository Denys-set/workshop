import { conjugateRegular, type StoredForm } from "@/lib/conjugation";
import { PERSONS, type Mood, type Tense } from "@/lib/conjugation/types";

/**
 * The verb dictionary.
 *
 * Regular verbs are produced entirely by the rule engine (all 8 tenses), so they only need a
 * dictionary entry here. Irregular verbs declare their forms per tense: a 6-person array when the
 * tense is irregular, or the literal "regular" when that tense follows the normal pattern (the
 * engine computes it). Futuro + condizionale are both derived from a single `futuroStem`.
 *
 * To add verbs, just extend REGULARS / IRREGULARS — everything downstream (levels, sampler,
 * materialization) picks them up automatically.
 */

type T6 = [string, string, string, string, string, string];

const FUTURO_ENDINGS = ["ò", "ai", "à", "emo", "ete", "anno"];
const CONDIZIONALE_ENDINGS = ["ei", "esti", "ebbe", "emmo", "este", "ebbero"];

// Tenses an irregular entry can declare explicitly (futuro/condizionale come from futuroStem).
type DeclarableTense =
  | "presente"
  | "imperfetto"
  | "passato_remoto"
  | "congiuntivo_presente"
  | "congiuntivo_imperfetto";

export interface RegularSeed {
  infinitive: string;
  english: string;
  russian: string;
  group: "-are" | "-ere" | "-ire";
  isc?: boolean;
  aux?: "avere" | "essere";
  isReflexive?: boolean;
}

export interface IrregularSeed {
  infinitive: string;
  english: string;
  russian: string;
  group: "-are" | "-ere" | "-ire";
  aux: "avere" | "essere";
  isReflexive?: boolean;
  participle: string;
  futuroStem: string;
  forms: Partial<Record<DeclarableTense, T6 | "regular">>;
}

function moodOf(tense: Tense): Mood {
  if (tense === "congiuntivo_presente" || tense === "congiuntivo_imperfetto") return "congiuntivo";
  if (tense === "condizionale_presente") return "condizionale";
  return "indicativo";
}

/**
 * Turn an irregular entry into the stored rows the DB holds and the engine reads — materializing
 * every tense (hand-written where irregular, engine-computed where "regular"), plus futuro,
 * condizionale and the past participle. This is the single source the seed and tests share.
 */
export function materializeIrregular(v: IrregularSeed): StoredForm[] {
  const rows: StoredForm[] = [];

  for (const [t, val] of Object.entries(v.forms) as [DeclarableTense, T6 | "regular"][]) {
    const mood = moodOf(t);
    if (val === "regular") {
      PERSONS.forEach((person) => {
        const form = conjugateRegular(v.infinitive, { mood, tense: t, person }, { isc: false });
        if (form) rows.push({ mood, tense: t, person, form });
      });
    } else {
      val.forEach((form, i) => rows.push({ mood, tense: t, person: PERSONS[i], form }));
    }
  }

  // Futuro + condizionale share the irregular stem.
  FUTURO_ENDINGS.forEach((e, i) =>
    rows.push({ mood: "indicativo", tense: "futuro_semplice", person: PERSONS[i], form: v.futuroStem + e })
  );
  CONDIZIONALE_ENDINGS.forEach((e, i) =>
    rows.push({ mood: "condizionale", tense: "condizionale_presente", person: PERSONS[i], form: v.futuroStem + e })
  );

  // Participle for passato prossimo composition.
  rows.push({ mood: "participio", tense: "passato", person: "ms", form: v.participle });
  return rows;
}

// ── Irregular verbs (fully tensed) ────────────────────────────────────────────
export const IRREGULARS: IrregularSeed[] = [
  {
    infinitive: "essere", english: "to be", russian: "быть", group: "-ere", aux: "essere", participle: "stato", futuroStem: "sar",
    forms: {
      presente: ["sono", "sei", "è", "siamo", "siete", "sono"],
      imperfetto: ["ero", "eri", "era", "eravamo", "eravate", "erano"],
      passato_remoto: ["fui", "fosti", "fu", "fummo", "foste", "furono"],
      congiuntivo_presente: ["sia", "sia", "sia", "siamo", "siate", "siano"],
      congiuntivo_imperfetto: ["fossi", "fossi", "fosse", "fossimo", "foste", "fossero"],
    },
  },
  {
    infinitive: "avere", english: "to have", russian: "иметь", group: "-ere", aux: "avere", participle: "avuto", futuroStem: "avr",
    forms: {
      presente: ["ho", "hai", "ha", "abbiamo", "avete", "hanno"],
      imperfetto: "regular",
      passato_remoto: ["ebbi", "avesti", "ebbe", "avemmo", "aveste", "ebbero"],
      congiuntivo_presente: ["abbia", "abbia", "abbia", "abbiamo", "abbiate", "abbiano"],
      congiuntivo_imperfetto: "regular",
    },
  },
  {
    infinitive: "fare", english: "to do/make", russian: "делать", group: "-are", aux: "avere", participle: "fatto", futuroStem: "far",
    forms: {
      presente: ["faccio", "fai", "fa", "facciamo", "fate", "fanno"],
      imperfetto: ["facevo", "facevi", "faceva", "facevamo", "facevate", "facevano"],
      passato_remoto: ["feci", "facesti", "fece", "facemmo", "faceste", "fecero"],
      congiuntivo_presente: ["faccia", "faccia", "faccia", "facciamo", "facciate", "facciano"],
      congiuntivo_imperfetto: ["facessi", "facessi", "facesse", "facessimo", "faceste", "facessero"],
    },
  },
  {
    infinitive: "andare", english: "to go", russian: "идти/ехать", group: "-are", aux: "essere", participle: "andato", futuroStem: "andr",
    forms: {
      presente: ["vado", "vai", "va", "andiamo", "andate", "vanno"],
      imperfetto: "regular",
      passato_remoto: "regular",
      congiuntivo_presente: ["vada", "vada", "vada", "andiamo", "andiate", "vadano"],
      congiuntivo_imperfetto: "regular",
    },
  },
  {
    infinitive: "stare", english: "to stay", russian: "находиться", group: "-are", aux: "essere", participle: "stato", futuroStem: "star",
    forms: {
      presente: ["sto", "stai", "sta", "stiamo", "state", "stanno"],
      imperfetto: "regular",
      passato_remoto: ["stetti", "stesti", "stette", "stemmo", "steste", "stettero"],
      congiuntivo_presente: ["stia", "stia", "stia", "stiamo", "stiate", "stiano"],
      congiuntivo_imperfetto: ["stessi", "stessi", "stesse", "stessimo", "steste", "stessero"],
    },
  },
  {
    infinitive: "dare", english: "to give", russian: "давать", group: "-are", aux: "avere", participle: "dato", futuroStem: "dar",
    forms: {
      presente: ["do", "dai", "dà", "diamo", "date", "danno"],
      imperfetto: "regular",
      passato_remoto: ["diedi", "desti", "diede", "demmo", "deste", "diedero"],
      congiuntivo_presente: ["dia", "dia", "dia", "diamo", "diate", "diano"],
      congiuntivo_imperfetto: ["dessi", "dessi", "desse", "dessimo", "deste", "dessero"],
    },
  },
  {
    infinitive: "dire", english: "to say", russian: "говорить/сказать", group: "-ire", aux: "avere", participle: "detto", futuroStem: "dir",
    forms: {
      presente: ["dico", "dici", "dice", "diciamo", "dite", "dicono"],
      imperfetto: ["dicevo", "dicevi", "diceva", "dicevamo", "dicevate", "dicevano"],
      passato_remoto: ["dissi", "dicesti", "disse", "dicemmo", "diceste", "dissero"],
      congiuntivo_presente: ["dica", "dica", "dica", "diciamo", "diciate", "dicano"],
      congiuntivo_imperfetto: ["dicessi", "dicessi", "dicesse", "dicessimo", "diceste", "dicessero"],
    },
  },
  {
    infinitive: "potere", english: "to be able to", russian: "мочь", group: "-ere", aux: "avere", participle: "potuto", futuroStem: "potr",
    forms: {
      presente: ["posso", "puoi", "può", "possiamo", "potete", "possono"],
      imperfetto: "regular",
      passato_remoto: "regular",
      congiuntivo_presente: ["possa", "possa", "possa", "possiamo", "possiate", "possano"],
      congiuntivo_imperfetto: "regular",
    },
  },
  {
    infinitive: "volere", english: "to want", russian: "хотеть", group: "-ere", aux: "avere", participle: "voluto", futuroStem: "vorr",
    forms: {
      presente: ["voglio", "vuoi", "vuole", "vogliamo", "volete", "vogliono"],
      imperfetto: "regular",
      passato_remoto: ["volli", "volesti", "volle", "volemmo", "voleste", "vollero"],
      congiuntivo_presente: ["voglia", "voglia", "voglia", "vogliamo", "vogliate", "vogliano"],
      congiuntivo_imperfetto: "regular",
    },
  },
  {
    infinitive: "dovere", english: "to have to", russian: "быть должным", group: "-ere", aux: "avere", participle: "dovuto", futuroStem: "dovr",
    forms: {
      presente: ["devo", "devi", "deve", "dobbiamo", "dovete", "devono"],
      imperfetto: "regular",
      passato_remoto: "regular",
      congiuntivo_presente: ["debba", "debba", "debba", "dobbiamo", "dobbiate", "debbano"],
      congiuntivo_imperfetto: "regular",
    },
  },
  {
    infinitive: "sapere", english: "to know", russian: "знать/уметь", group: "-ere", aux: "avere", participle: "saputo", futuroStem: "sapr",
    forms: {
      presente: ["so", "sai", "sa", "sappiamo", "sapete", "sanno"],
      imperfetto: "regular",
      passato_remoto: ["seppi", "sapesti", "seppe", "sapemmo", "sapeste", "seppero"],
      congiuntivo_presente: ["sappia", "sappia", "sappia", "sappiamo", "sappiate", "sappiano"],
      congiuntivo_imperfetto: "regular",
    },
  },
  {
    infinitive: "venire", english: "to come", russian: "приходить", group: "-ire", aux: "essere", participle: "venuto", futuroStem: "verr",
    forms: {
      presente: ["vengo", "vieni", "viene", "veniamo", "venite", "vengono"],
      imperfetto: "regular",
      passato_remoto: ["venni", "venisti", "venne", "venimmo", "veniste", "vennero"],
      congiuntivo_presente: ["venga", "venga", "venga", "veniamo", "veniate", "vengano"],
      congiuntivo_imperfetto: "regular",
    },
  },
  {
    infinitive: "uscire", english: "to go out", russian: "выходить", group: "-ire", aux: "essere", participle: "uscito", futuroStem: "uscir",
    forms: {
      presente: ["esco", "esci", "esce", "usciamo", "uscite", "escono"],
      imperfetto: "regular",
      passato_remoto: "regular",
      congiuntivo_presente: ["esca", "esca", "esca", "usciamo", "usciate", "escano"],
      congiuntivo_imperfetto: "regular",
    },
  },
  {
    infinitive: "bere", english: "to drink", russian: "пить", group: "-ere", aux: "avere", participle: "bevuto", futuroStem: "berr",
    forms: {
      presente: ["bevo", "bevi", "beve", "beviamo", "bevete", "bevono"],
      imperfetto: ["bevevo", "bevevi", "beveva", "bevevamo", "bevevate", "bevevano"],
      passato_remoto: ["bevvi", "bevesti", "bevve", "bevemmo", "beveste", "bevvero"],
      congiuntivo_presente: ["beva", "beva", "beva", "beviamo", "beviate", "bevano"],
      congiuntivo_imperfetto: ["bevessi", "bevessi", "bevesse", "bevessimo", "beveste", "bevessero"],
    },
  },
];

// ── Regular verbs (all tenses come from the rule engine) ──────────────────────
const E = "essere" as const;
export const REGULARS: RegularSeed[] = [
  // -are
  { infinitive: "parlare", english: "to speak", russian: "говорить", group: "-are" },
  { infinitive: "lavorare", english: "to work", russian: "работать", group: "-are" },
  { infinitive: "guardare", english: "to watch", russian: "смотреть", group: "-are" },
  { infinitive: "amare", english: "to love", russian: "любить", group: "-are" },
  { infinitive: "mangiare", english: "to eat", russian: "есть", group: "-are" },
  { infinitive: "abitare", english: "to live (reside)", russian: "жить (проживать)", group: "-are" },
  { infinitive: "ascoltare", english: "to listen", russian: "слушать", group: "-are" },
  { infinitive: "aspettare", english: "to wait", russian: "ждать", group: "-are" },
  { infinitive: "cantare", english: "to sing", russian: "петь", group: "-are" },
  { infinitive: "chiamare", english: "to call", russian: "звать/называть", group: "-are" },
  { infinitive: "comprare", english: "to buy", russian: "покупать", group: "-are" },
  { infinitive: "cucinare", english: "to cook", russian: "готовить", group: "-are" },
  { infinitive: "desiderare", english: "to wish", russian: "желать", group: "-are" },
  { infinitive: "domandare", english: "to ask", russian: "спрашивать", group: "-are" },
  { infinitive: "guidare", english: "to drive", russian: "водить", group: "-are" },
  { infinitive: "imparare", english: "to learn", russian: "учить(ся)", group: "-are" },
  { infinitive: "incontrare", english: "to meet", russian: "встречать", group: "-are" },
  { infinitive: "insegnare", english: "to teach", russian: "преподавать", group: "-are" },
  { infinitive: "lasciare", english: "to leave/let", russian: "оставлять", group: "-are" },
  { infinitive: "lavare", english: "to wash", russian: "мыть", group: "-are" },
  { infinitive: "pensare", english: "to think", russian: "думать", group: "-are" },
  { infinitive: "portare", english: "to bring/wear", russian: "нести/носить", group: "-are" },
  { infinitive: "provare", english: "to try", russian: "пробовать", group: "-are" },
  { infinitive: "ricordare", english: "to remember", russian: "помнить", group: "-are" },
  { infinitive: "salutare", english: "to greet", russian: "приветствовать", group: "-are" },
  { infinitive: "studiare", english: "to study", russian: "изучать", group: "-are" },
  { infinitive: "suonare", english: "to play (music)", russian: "играть (на инструменте)", group: "-are" },
  { infinitive: "telefonare", english: "to phone", russian: "звонить", group: "-are" },
  { infinitive: "trovare", english: "to find", russian: "находить", group: "-are" },
  { infinitive: "usare", english: "to use", russian: "использовать", group: "-are" },
  { infinitive: "viaggiare", english: "to travel", russian: "путешествовать", group: "-are" },
  { infinitive: "visitare", english: "to visit", russian: "посещать", group: "-are" },
  { infinitive: "nuotare", english: "to swim", russian: "плавать", group: "-are" },
  { infinitive: "cercare", english: "to look for", russian: "искать", group: "-are" },
  { infinitive: "giocare", english: "to play", russian: "играть", group: "-are" },
  { infinitive: "pagare", english: "to pay", russian: "платить", group: "-are" },
  { infinitive: "spiegare", english: "to explain", russian: "объяснять", group: "-are" },
  { infinitive: "dimenticare", english: "to forget", russian: "забывать", group: "-are" },
  { infinitive: "cominciare", english: "to begin", russian: "начинать", group: "-are" },
  { infinitive: "pranzare", english: "to have lunch", russian: "обедать", group: "-are" },
  { infinitive: "cenare", english: "to have dinner", russian: "ужинать", group: "-are" },
  { infinitive: "arrivare", english: "to arrive", russian: "прибывать", group: "-are", aux: E },
  { infinitive: "entrare", english: "to enter", russian: "входить", group: "-are", aux: E },
  { infinitive: "tornare", english: "to return", russian: "возвращаться", group: "-are", aux: E },
  { infinitive: "diventare", english: "to become", russian: "становиться", group: "-are", aux: E },
  { infinitive: "restare", english: "to stay", russian: "оставаться", group: "-are", aux: E },
  // -ere
  { infinitive: "credere", english: "to believe", russian: "верить", group: "-ere" },
  { infinitive: "vendere", english: "to sell", russian: "продавать", group: "-ere" },
  { infinitive: "ricevere", english: "to receive", russian: "получать", group: "-ere" },
  { infinitive: "temere", english: "to fear", russian: "бояться", group: "-ere" },
  { infinitive: "battere", english: "to beat", russian: "бить", group: "-ere" },
  { infinitive: "ripetere", english: "to repeat", russian: "повторять", group: "-ere" },
  { infinitive: "cedere", english: "to yield", russian: "уступать", group: "-ere" },
  { infinitive: "premere", english: "to press", russian: "нажимать", group: "-ere" },
  { infinitive: "godere", english: "to enjoy", russian: "наслаждаться", group: "-ere" },
  // -ire (non-isc)
  { infinitive: "dormire", english: "to sleep", russian: "спать", group: "-ire" },
  { infinitive: "sentire", english: "to hear/feel", russian: "слышать/чувствовать", group: "-ire" },
  { infinitive: "servire", english: "to serve", russian: "служить/подавать", group: "-ire" },
  { infinitive: "seguire", english: "to follow", russian: "следовать", group: "-ire" },
  { infinitive: "avvertire", english: "to warn", russian: "предупреждать", group: "-ire" },
  { infinitive: "vestire", english: "to dress", russian: "одевать", group: "-ire" },
  { infinitive: "bollire", english: "to boil", russian: "кипеть", group: "-ire" },
  { infinitive: "partire", english: "to leave", russian: "уезжать", group: "-ire", aux: E },
  { infinitive: "fuggire", english: "to flee", russian: "убегать", group: "-ire", aux: E },
  // -ire (isc)
  { infinitive: "capire", english: "to understand", russian: "понимать", group: "-ire", isc: true },
  { infinitive: "finire", english: "to finish", russian: "заканчивать", group: "-ire", isc: true },
  { infinitive: "preferire", english: "to prefer", russian: "предпочитать", group: "-ire", isc: true },
  { infinitive: "pulire", english: "to clean", russian: "чистить", group: "-ire", isc: true },
  { infinitive: "costruire", english: "to build", russian: "строить", group: "-ire", isc: true },
  { infinitive: "spedire", english: "to send", russian: "отправлять", group: "-ire", isc: true },
  { infinitive: "punire", english: "to punish", russian: "наказывать", group: "-ire", isc: true },
  { infinitive: "unire", english: "to unite", russian: "соединять", group: "-ire", isc: true },
  { infinitive: "stabilire", english: "to establish", russian: "устанавливать", group: "-ire", isc: true },
  { infinitive: "restituire", english: "to give back", russian: "возвращать", group: "-ire", isc: true },
  { infinitive: "suggerire", english: "to suggest", russian: "предлагать", group: "-ire", isc: true },
  { infinitive: "gestire", english: "to manage", russian: "управлять", group: "-ire", isc: true },
  { infinitive: "colpire", english: "to hit", russian: "ударять", group: "-ire", isc: true },
  { infinitive: "fornire", english: "to supply", russian: "снабжать", group: "-ire", isc: true },
  { infinitive: "guarire", english: "to heal", russian: "исцелять", group: "-ire", isc: true },
  { infinitive: "tradire", english: "to betray", russian: "предавать", group: "-ire", isc: true },
];

// ── Level map ─────────────────────────────────────────────────────────────────
export const LEVELS = [
  { order: 1, title: "Presente · -are", mood: "indicativo", tense: "presente", verbGroup: "-are", mode: "multiple_choice", requiredXp: 0, description: "Regular -are verbs in the present tense." },
  { order: 2, title: "Presente · -ere / -ire", mood: "indicativo", tense: "presente", verbGroup: "regular_ere_ire", mode: "multiple_choice", requiredXp: 40, description: "Regular -ere and -ire verbs in the present." },
  { order: 3, title: "Presente · essere & avere", mood: "indicativo", tense: "presente", verbGroup: "essere_avere", mode: "type", requiredXp: 90, description: "The two essential irregulars." },
  { order: 4, title: "Presente · core irregulars", mood: "indicativo", tense: "presente", verbGroup: "core_irregulars", mode: "type", requiredXp: 150, description: "fare, andare, stare, dare." },
  { order: 5, title: "Passato prossimo · avere & essere", mood: "indicativo", tense: "passato_prossimo", verbGroup: "mixed", mode: "fill_blank", requiredXp: 220, description: "The past tense with both auxiliaries, including agreement." },
  { order: 6, title: "Imperfetto · tutti", mood: "indicativo", tense: "imperfetto", verbGroup: "mixed", mode: "type", requiredXp: 320, description: "The imperfect across all verbs." },
  { order: 7, title: "Futuro semplice · tutti", mood: "indicativo", tense: "futuro_semplice", verbGroup: "mixed", mode: "type", requiredXp: 430, description: "The simple future, regular and irregular." },
  { order: 8, title: "Condizionale · tutti", mood: "condizionale", tense: "condizionale_presente", verbGroup: "mixed", mode: "type", requiredXp: 550, description: "The present conditional." },
  { order: 9, title: "Passato remoto · tutti", mood: "indicativo", tense: "passato_remoto", verbGroup: "mixed", mode: "type", requiredXp: 680, description: "The historic past, including irregular stems." },
  { order: 10, title: "Congiuntivo presente · tutti", mood: "congiuntivo", tense: "congiuntivo_presente", verbGroup: "mixed", mode: "type", requiredXp: 820, description: "The present subjunctive." },
  { order: 11, title: "Congiuntivo imperfetto · tutti", mood: "congiuntivo", tense: "congiuntivo_imperfetto", verbGroup: "mixed", mode: "type", requiredXp: 970, description: "The imperfect subjunctive." },
  { order: 12, title: "BOSS · tutto insieme", mood: "indicativo", tense: "mixed", verbGroup: "mixed", mode: "type", requiredXp: 1150, description: "Every verb, every tense, fewer hearts." },
];
