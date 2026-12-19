import { describe, expect, it } from "vitest";
import { conjugateVerb, type ConjugatableVerb, type StoredForm } from "./index";
import { conjugateRegular, regularParticiple } from "./rules";
import { PERSONS, type ConjSpec, type Person } from "./types";

function row(infinitive: string, tense: ConjSpec["tense"], mood: ConjSpec["mood"] = "indicativo") {
  return PERSONS.map((p) => conjugateRegular(infinitive, { mood, tense, person: p }));
}

describe("regular presente", () => {
  it("-are (parlare)", () => {
    expect(row("parlare", "presente")).toEqual([
      "parlo", "parli", "parla", "parliamo", "parlate", "parlano",
    ]);
  });
  it("-ere (credere)", () => {
    expect(row("credere", "presente")).toEqual([
      "credo", "credi", "crede", "crediamo", "credete", "credono",
    ]);
  });
  it("-ire plain (dormire)", () => {
    expect(row("dormire", "presente")).toEqual([
      "dormo", "dormi", "dorme", "dormiamo", "dormite", "dormono",
    ]);
  });
  it("-ire isc (finire)", () => {
    const forms = PERSONS.map((p) =>
      conjugateRegular("finire", { mood: "indicativo", tense: "presente", person: p }, { isc: true })
    );
    expect(forms).toEqual([
      "finisco", "finisci", "finisce", "finiamo", "finite", "finiscono",
    ]);
  });
  it("-iare collapses the i (mangiare)", () => {
    expect(row("mangiare", "presente")).toEqual([
      "mangio", "mangi", "mangia", "mangiamo", "mangiate", "mangiano",
    ]);
  });
  it("-care keeps hard c (cercare)", () => {
    expect(row("cercare", "presente")).toEqual([
      "cerco", "cerchi", "cerca", "cerchiamo", "cercate", "cercano",
    ]);
  });
});

describe("regular imperfetto", () => {
  it("parlare", () => {
    expect(row("parlare", "imperfetto")).toEqual([
      "parlavo", "parlavi", "parlava", "parlavamo", "parlavate", "parlavano",
    ]);
  });
  it("dormire", () => {
    expect(row("dormire", "imperfetto")).toEqual([
      "dormivo", "dormivi", "dormiva", "dormivamo", "dormivate", "dormivano",
    ]);
  });
});

describe("regular futuro semplice", () => {
  it("parlare", () => {
    expect(row("parlare", "futuro_semplice")).toEqual([
      "parlerò", "parlerai", "parlerà", "parleremo", "parlerete", "parleranno",
    ]);
  });
  it("credere", () => {
    expect(row("credere", "futuro_semplice")[0]).toBe("crederò");
  });
  it("dormire", () => {
    expect(row("dormire", "futuro_semplice")[0]).toBe("dormirò");
  });
  it("mangiare drops the i", () => {
    expect(row("mangiare", "futuro_semplice")[0]).toBe("mangerò");
  });
  it("cercare keeps hard c", () => {
    expect(row("cercare", "futuro_semplice")[0]).toBe("cercherò");
  });
});

describe("regular condizionale presente", () => {
  it("parlare", () => {
    expect(row("parlare", "condizionale_presente", "condizionale")).toEqual([
      "parlerei", "parleresti", "parlerebbe", "parleremmo", "parlereste", "parlerebbero",
    ]);
  });
});

describe("regular congiuntivo presente", () => {
  it("parlare", () => {
    expect(row("parlare", "congiuntivo_presente", "congiuntivo")).toEqual([
      "parli", "parli", "parli", "parliamo", "parliate", "parlino",
    ]);
  });
  it("credere", () => {
    expect(row("credere", "congiuntivo_presente", "congiuntivo")).toEqual([
      "creda", "creda", "creda", "crediamo", "crediate", "credano",
    ]);
  });
});

describe("participles + passato prossimo", () => {
  it("regular participles", () => {
    expect(regularParticiple("parlare")).toBe("parlato");
    expect(regularParticiple("credere")).toBe("creduto");
    expect(regularParticiple("dormire")).toBe("dormito");
  });

  it("avere-aux passato prossimo (parlare)", () => {
    const parlare: ConjugatableVerb = {
      infinitive: "parlare", group: "-are", isIrregular: false, isc: false, aux: "avere",
    };
    const forms = PERSONS.map((p) =>
      conjugateVerb(parlare, { mood: "indicativo", tense: "passato_prossimo", person: p })
    );
    expect(forms).toEqual([
      "ho parlato", "hai parlato", "ha parlato",
      "abbiamo parlato", "avete parlato", "hanno parlato",
    ]);
  });

  it("essere-aux agrees in number (andare, irregular participle)", () => {
    const andare: ConjugatableVerb = {
      infinitive: "andare", group: "-are", isIrregular: true, isc: false, aux: "essere",
    };
    const stored: StoredForm[] = [
      { mood: "participio", tense: "passato", person: "ms", form: "andato" },
    ];
    const forms = PERSONS.map((p) =>
      conjugateVerb(andare, { mood: "indicativo", tense: "passato_prossimo", person: p }, stored)
    );
    expect(forms).toEqual([
      "sono andato", "sei andato", "è andato",
      "siamo andati", "siete andati", "sono andati",
    ]);
  });
});

describe("irregular dispatch", () => {
  const essere: ConjugatableVerb = {
    infinitive: "essere", group: "-ere", isIrregular: true, isc: false, aux: "essere",
  };
  const stored: StoredForm[] = (
    ["sono", "sei", "è", "siamo", "siete", "sono"] as string[]
  ).map((form, i) => ({
    mood: "indicativo", tense: "presente", person: PERSONS[i] as Person, form,
  }));

  it("uses stored irregular presente", () => {
    const forms = PERSONS.map((p) =>
      conjugateVerb(essere, { mood: "indicativo", tense: "presente", person: p }, stored)
    );
    expect(forms).toEqual(["sono", "sei", "è", "siamo", "siete", "sono"]);
  });

  it("returns null for an irregular tense we did not store (never guesses)", () => {
    const r = conjugateVerb(
      essere,
      { mood: "indicativo", tense: "imperfetto", person: "1s" },
      stored
    );
    expect(r).toBeNull();
  });
});
