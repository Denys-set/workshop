import { describe, expect, it } from "vitest";
import { CATEGORY_PRECEDENCE, classifyMistake, type MistakeCategory } from "./coach-classify";

describe("CATEGORY_PRECEDENCE", () => {
  it("is ordered: wrong_auxiliary_agreement > wrong_stem_irregular > wrong_ending > typo", () => {
    expect(CATEGORY_PRECEDENCE).toEqual([
      "wrong_auxiliary_agreement",
      "wrong_stem_irregular",
      "wrong_ending",
      "typo",
    ]);
  });
});

describe("classifyMistake", () => {
  it("returns the single matching starter category", () => {
    const result = classifyMistake(
      "parlo",
      [{ variant: "parlo", category: "wrong_ending" }],
      { isVerbTarget: true },
    );
    expect(result).toBe("wrong_ending");
  });

  it("applies precedence when an answer matches multiple tagged categories", () => {
    const result = classifyMistake(
      "ho parlato",
      [
        { variant: "ho parlato", category: "wrong_ending" },
        { variant: "ho parlato", category: "wrong_auxiliary_agreement" },
      ],
      { isVerbTarget: true },
    );
    expect(result).toBe("wrong_auxiliary_agreement");
  });

  it("falls back to other when no wrong-variant row matches, verb target", () => {
    const result = classifyMistake(
      "xyz",
      [{ variant: "parlo", category: "wrong_ending" }],
      { isVerbTarget: true },
    );
    expect(result).toBe("other");
  });

  it("falls back to other when the mismatch is not on the verb target, even if it matches a tagged variant", () => {
    const result = classifyMistake(
      "parlo",
      [{ variant: "parlo", category: "wrong_ending" }],
      { isVerbTarget: false },
    );
    expect(result).toBe("other");
  });

  it("classifies a compound-tense auxiliary-only error as a starter category (auxiliary+participle treated as one verb target)", () => {
    const result = classifyMistake(
      "ha parlato",
      [{ variant: "ha parlato", category: "wrong_auxiliary_agreement" }],
      { isVerbTarget: true },
    );
    expect(result).toBe("wrong_auxiliary_agreement");
  });

  it("still applies starter-category precedence for the verb error when another word is also wrong", () => {
    const result = classifyMistake(
      "ieri ha parlato",
      [{ variant: "ieri ha parlato", category: "wrong_auxiliary_agreement" }],
      { isVerbTarget: true },
    );
    expect(result).toBe("wrong_auxiliary_agreement");
  });

  it("type MistakeCategory accepts all five category labels", () => {
    const categories: MistakeCategory[] = [
      "wrong_ending",
      "wrong_stem_irregular",
      "wrong_auxiliary_agreement",
      "typo",
      "other",
    ];
    expect(categories).toHaveLength(5);
  });
});
