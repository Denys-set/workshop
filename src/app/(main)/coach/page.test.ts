import { describe, it, expect } from "vitest";
import { buildCoachTenseRows, ALL_COACH_TENSES } from "./page";
import type { GameLevel } from "@/db/schema";

/**
 * Pure logic for SCR-01 — the coach tense list (AC-06, list-screen half):
 * all 8 game tenses always render; a tense is unlocked once its earliest
 * game_levels row is unlocked (same rule as src/app/map/page.tsx / isLevelUnlocked),
 * never hidden when locked — just shown with a name + unlock-level hint.
 */

function level(partial: Partial<GameLevel> & Pick<GameLevel, "order" | "tense">): GameLevel {
  return {
    id: partial.order,
    title: `Level ${partial.order}`,
    mood: "indicativo",
    verbGroup: "-are",
    mode: "type",
    requiredXp: 0,
    description: "",
    ...partial,
  };
}

describe("buildCoachTenseRows", () => {
  it("always renders all 8 fixed tenses, even when only some have game_levels rows", () => {
    const levels: GameLevel[] = [
      level({ order: 1, tense: "presente", requiredXp: 0 }),
      level({ order: 2, tense: "imperfetto", requiredXp: 50 }),
    ];
    const rows = buildCoachTenseRows(levels, new Map(), 0);

    expect(rows).toHaveLength(8);
    expect(new Set(rows.map((r) => r.tense))).toEqual(new Set(ALL_COACH_TENSES));
  });

  it("marks a tense unlocked when its earliest level is unlocked (enough xp, no predecessor gate)", () => {
    const levels: GameLevel[] = [
      level({ order: 1, tense: "presente", requiredXp: 0 }),
    ];
    const rows = buildCoachTenseRows(levels, new Map(), 100);
    const presente = rows.find((r) => r.tense === "presente");

    expect(presente).toBeDefined();
    expect(presente!.unlocked).toBe(true);
    expect(presente!.unlockHint).toBeNull();
  });

  it("marks a tense locked and never hides it, surfacing the unlock-level hint (AC-06)", () => {
    const levels: GameLevel[] = [
      level({ id: 1, order: 1, tense: "presente", requiredXp: 0 }),
      level({ id: 2, order: 2, tense: "imperfetto", requiredXp: 500, title: "Imperfect Tense Basics" }),
    ];
    // New player: no xp, no stars on anything.
    const rows = buildCoachTenseRows(levels, new Map(), 0);
    const imperfetto = rows.find((r) => r.tense === "imperfetto");

    expect(imperfetto).toBeDefined();
    expect(imperfetto!.unlocked).toBe(false);
    expect(imperfetto!.unlockHint).toBe("Imperfect Tense Basics");
  });

  it("a tense with no game_levels row at all still renders, locked, with no crash", () => {
    const levels: GameLevel[] = [
      level({ order: 1, tense: "presente", requiredXp: 0 }),
    ];
    const rows = buildCoachTenseRows(levels, new Map(), 0);
    const passatoRemoto = rows.find((r) => r.tense === "passato_remoto");

    expect(passatoRemoto).toBeDefined();
    expect(passatoRemoto!.unlocked).toBe(false);
  });
});
