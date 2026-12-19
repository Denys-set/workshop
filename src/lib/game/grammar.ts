/**
 * Short grammar briefings shown before a topic starts: the rule(s) + a few worked examples.
 * Keyed off a level's tense (and verb group, for the present tense). English for now.
 */

export interface GrammarExample {
  it: string;
  en: string;
}

export interface GrammarContent {
  title: string;
  intro: string;
  rules: string[];
  examples: GrammarExample[];
}

interface LevelLike {
  title: string;
  tense: string;
  verbGroup: string;
}

export function getGrammar(level: LevelLike): GrammarContent | null {
  const { tense, verbGroup } = level;

  if (tense === "presente") {
    if (verbGroup === "-are") {
      return {
        title: "Presente · regular -are",
        intro: "Drop -are from the infinitive and add the present-tense endings.",
        rules: ["io -o · tu -i · lui/lei -a", "noi -iamo · voi -ate · loro -ano"],
        examples: [
          { it: "io parlo", en: "I speak" },
          { it: "noi parliamo", en: "we speak" },
          { it: "loro parlano", en: "they speak" },
        ],
      };
    }
    if (verbGroup === "regular_ere_ire") {
      return {
        title: "Presente · regular -ere / -ire",
        intro: "Drop the ending and add the -ere/-ire endings. Some -ire verbs insert -isc- (capire → capisco).",
        rules: ["-ere: -o -i -e -iamo -ete -ono", "-ire: -o -i -e -iamo -ite -ono", "-ire (isc): -isco -isci -isce -iamo -ite -iscono"],
        examples: [
          { it: "io credo", en: "I believe" },
          { it: "tu dormi", en: "you sleep" },
          { it: "lui capisce", en: "he understands" },
        ],
      };
    }
    if (verbGroup === "essere_avere") {
      return {
        title: "Presente · essere & avere",
        intro: "The two most important verbs are irregular — learn them by heart.",
        rules: ["essere: sono · sei · è · siamo · siete · sono", "avere: ho · hai · ha · abbiamo · avete · hanno"],
        examples: [
          { it: "io sono", en: "I am" },
          { it: "tu hai", en: "you have" },
          { it: "noi siamo", en: "we are" },
        ],
      };
    }
    if (verbGroup === "core_irregulars") {
      return {
        title: "Presente · core irregulars",
        intro: "fare, andare, stare and dare are irregular in the present. Memorise these patterns.",
        rules: ["fare: faccio · fai · fa · facciamo · fate · fanno", "andare: vado · vai · va · andiamo · andate · vanno", "stare: sto · stai · sta · …  ·  dare: do · dai · dà · …"],
        examples: [
          { it: "io faccio", en: "I do/make" },
          { it: "tu vai", en: "you go" },
          { it: "lui sta", en: "he stays" },
        ],
      };
    }
  }

  if (tense === "passato_prossimo") {
    return {
      title: "Passato prossimo",
      intro: "Present of the auxiliary (avere or essere) + the past participle. Participle: -are→-ato, -ere→-uto, -ire→-ito. With essere (movement/change verbs: andare, venire, partire, essere…) the participle agrees with the subject.",
      rules: ["avere + participle (invariable): ho parlato", "essere + participle (agrees -o/-a/-i/-e): sono andato/a"],
      examples: [
        { it: "ho mangiato", en: "I have eaten" },
        { it: "sei venuto", en: "you have come" },
        { it: "siamo andati", en: "we have gone" },
      ],
    };
  }

  if (tense === "imperfetto") {
    return {
      title: "Imperfetto",
      intro: "The 'background' past — ongoing, habitual or descriptive. Add -av-/-ev-/-iv- + endings to the stem.",
      rules: ["-are: -avo -avi -ava -avamo -avate -avano", "-ere: -evo …  ·  -ire: -ivo …", "Irregular: ero (essere), facevo (fare), dicevo (dire), bevevo (bere)"],
      examples: [
        { it: "io parlavo", en: "I used to speak" },
        { it: "ero stanco", en: "I was tired" },
        { it: "lui faceva", en: "he was doing" },
      ],
    };
  }

  if (tense === "futuro_semplice") {
    return {
      title: "Futuro semplice",
      intro: "Future stem (-are → -er-) + the endings below. Many common verbs have an irregular stem.",
      rules: ["-ò -ai -à -emo -ete -anno", "parlare → parler- · credere → creder- · dormire → dormir-", "Irregular stems: sar- (essere), avr- (avere), andr-, farò, vorr-"],
      examples: [
        { it: "parlerò", en: "I will speak" },
        { it: "sarò", en: "I will be" },
        { it: "andremo", en: "we will go" },
      ],
    };
  }

  if (tense === "condizionale_presente") {
    return {
      title: "Condizionale presente",
      intro: "The 'would' form. Same stem as the future + the conditional endings.",
      rules: ["-ei -esti -ebbe -emmo -este -ebbero", "Stem = future stem (parler-, sar-, vorr-…)"],
      examples: [
        { it: "parlerei", en: "I would speak" },
        { it: "vorrei", en: "I would like" },
        { it: "sarebbe", en: "it would be" },
      ],
    };
  }

  if (tense === "passato_remoto") {
    return {
      title: "Passato remoto",
      intro: "The historic/literary past (storytelling). Regular endings below; many frequent verbs are irregular in the io/lui/loro forms.",
      rules: ["-are: -ai -asti -ò -ammo -aste -arono", "-ere: -ei …  ·  -ire: -ii …", "Irregular: fui (essere), ebbi (avere), feci (fare), venni (venire)"],
      examples: [
        { it: "parlai", en: "I spoke" },
        { it: "fece", en: "he did" },
        { it: "vennero", en: "they came" },
      ],
    };
  }

  if (tense === "congiuntivo_presente") {
    return {
      title: "Congiuntivo presente",
      intro: "The subjunctive — after doubt, wish, emotion or opinion (penso che…, voglio che…).",
      rules: ["-are: -i -i -i -iamo -iate -ino", "-ere/-ire: -a -a -a -iamo -iate -ano", "Irregular: sia (essere), abbia (avere), faccia, vada"],
      examples: [
        { it: "che io parli", en: "that I speak" },
        { it: "che tu sia", en: "that you be" },
        { it: "che lui abbia", en: "that he have" },
      ],
    };
  }

  if (tense === "congiuntivo_imperfetto") {
    return {
      title: "Congiuntivo imperfetto",
      intro: "Past subjunctive — after a past opinion or in hypotheticals (se io fossi…, pensavo che…).",
      rules: ["-are: -assi -assi -asse -assimo -aste -assero", "-ere: -essi …  ·  -ire: -issi …", "Irregular: fossi (essere), facessi, dessi, stessi"],
      examples: [
        { it: "se io parlassi", en: "if I spoke" },
        { it: "se fossi ricco", en: "if I were rich" },
        { it: "che facesse", en: "that he did" },
      ],
    };
  }

  if (tense === "mixed") {
    return {
      title: "BOSS — tutto insieme",
      intro: "Everything together: every verb, every tense. Trust what you've learned — read the tense label on each card carefully!",
      rules: ["All tenses from presente to congiuntivo", "Regular and irregular verbs mixed", "Fewer hearts — stay sharp"],
      examples: [
        { it: "ho fatto", en: "I did (passato prossimo)" },
        { it: "farei", en: "I would do (condizionale)" },
        { it: "che io faccia", en: "that I do (congiuntivo)" },
      ],
    };
  }

  return null;
}
