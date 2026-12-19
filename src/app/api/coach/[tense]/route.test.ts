import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import {
  coachAcceptedVariants,
  coachExercises,
  coachWrongVariants,
  gameLevels,
  verbs,
  type User,
} from "@/db/schema";

const { getCurrentUserMock, getCoachContentMock } = vi.hoisted(() => ({
  getCurrentUserMock: vi.fn(),
  getCoachContentMock: vi.fn(),
}));

vi.mock("@/lib/auth/current-user", () => ({
  getCurrentUser: getCurrentUserMock,
}));

vi.mock("@/lib/game/coach", () => ({
  getCoachContent: getCoachContentMock,
}));

import { GET } from "./route";

/**
 * T6 — GET /api/coach/[tense]: auth gate, maps getCoachContent's discriminated result to the
 * contract's HTTP statuses + error envelope (contracts/openapi.yaml getCoachContent operation).
 */

function baseUser(): User {
  return {
    id: 1,
    username: "tester",
    passwordHash: "x",
    xp: 0,
    streakCount: 0,
    lastPlayedAt: null,
    settings: "{}",
    createdAt: new Date().toISOString(),
  } as unknown as User;
}

function makeRequest() {
  return new Request("http://localhost/api/coach/presente");
}

describe("GET /api/coach/[tense]", () => {
  beforeEach(() => {
    getCurrentUserMock.mockReset();
    getCoachContentMock.mockReset();
  });

  it("returns 401 coach.unauthorized when there is no session", async () => {
    getCurrentUserMock.mockResolvedValue(null);

    const res = await GET(makeRequest(), { params: Promise.resolve({ tense: "presente" }) });

    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body).toEqual({
      code: "coach.unauthorized",
      message: "Log in to use the grammar coach.",
    });
    expect(getCoachContentMock).not.toHaveBeenCalled();
  });

  it("returns 403 coach.tense_locked with unlocksAtLevelId when the tense isn't unlocked", async () => {
    getCurrentUserMock.mockResolvedValue(baseUser());
    getCoachContentMock.mockReturnValue({ kind: "locked", unlocksAtLevelId: 7 });

    const res = await GET(makeRequest(), { params: Promise.resolve({ tense: "futuro_semplice" }) });

    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body).toEqual({
      code: "coach.tense_locked",
      message: expect.any(String),
      details: { unlocksAtLevelId: 7 },
    });
    expect(getCoachContentMock).toHaveBeenCalledWith("futuro_semplice", expect.any(Object));
  });

  it("returns 404 coach.tense_not_found when the tense is unknown", async () => {
    getCurrentUserMock.mockResolvedValue(baseUser());
    getCoachContentMock.mockReturnValue({ kind: "not_found" });

    const res = await GET(makeRequest(), { params: Promise.resolve({ tense: "bogus" }) });

    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body).toEqual({
      code: "coach.tense_not_found",
      message: expect.any(String),
    });
  });

  it("returns 200 with the CoachContent shape on success", async () => {
    getCurrentUserMock.mockResolvedValue(baseUser());
    const content = {
      kind: "ok" as const,
      tense: "presente",
      grammar: {
        title: "Presente · regular -are",
        intro: "Drop -are from the infinitive and add the present-tense endings.",
        rules: ["io -o · tu -i · lui/lei -a"],
        examples: [{ it: "io parlo", en: "I speak" }],
      },
      practiceAvailable: true,
      nextExercise: {
        exerciseId: 101,
        type: "single_word",
        person: "1s",
        prompt: "io ___ (parlare)",
      },
    };
    getCoachContentMock.mockReturnValue(content);

    const res = await GET(makeRequest(), { params: Promise.resolve({ tense: "presente" }) });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      tense: "presente",
      grammar: content.grammar,
      practiceAvailable: true,
      nextExercise: content.nextExercise,
    });
  });
});

/**
 * T8 — response-shape contract test (ADR-0002, sad.md §10 QG-2): proves the route never
 * serializes raw accepted/wrong-variant data, by exercising the REAL T4 `getCoachContent`
 * against a real seeded in-memory sqlite db. The file-level `vi.mock("@/lib/game/coach", ...)`
 * above is global to this test file (Vitest resolves the mock dynamically, not just at first
 * import), so `vi.unmock`/`vi.resetModules()` mid-file would corrupt the other, already-mocked
 * tests. Instead, `vi.importActual` pulls the real, unmocked implementation and this test points
 * `getCoachContentMock`'s implementation at it for just this one call — the route handler (GET)
 * itself is never mocked, and it now runs the real T4 logic end to end against a real db.
 */
describe("GET /api/coach/[tense] — no-leak contract (T8)", () => {
  afterEach(() => {
    getCoachContentMock.mockReset();
    getCurrentUserMock.mockReset();
  });

  it("never leaks accepted/wrong-variant data in the real response (AC-02, QG-2)", async () => {
    const actualCoach =
      await vi.importActual<typeof import("@/lib/game/coach")>("@/lib/game/coach");
    getCoachContentMock.mockImplementation(actualCoach.getCoachContent);

    const sqlite = new Database(":memory:");
    try {
      sqlite.pragma("foreign_keys = ON");
      const db = drizzle(sqlite, { schema });
      migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });

      db.insert(gameLevels)
        .values({
          order: 1,
          title: "Presente · -are",
          mood: "indicativo",
          tense: "presente",
          verbGroup: "-are",
          mode: "multiple_choice",
          requiredXp: 0,
          description: "Regular -are verbs in the present tense.",
        })
        .run();
      const [verb] = db
        .insert(verbs)
        .values({ infinitive: "parlare", english: "to speak", group: "-are", frequencyRank: 1 })
        .returning()
        .all();
      const [exercise] = db
        .insert(coachExercises)
        .values({
          tense: "presente",
          verbId: verb.id,
          person: "1s",
          type: "single_word",
          prompt: "io ___ (parlare)",
          order: 1,
        })
        .returning()
        .all();
      db.insert(coachAcceptedVariants)
        .values([
          { exerciseId: exercise.id, variant: "ZQMARKERALPHA999" },
          { exerciseId: exercise.id, variant: "ZQMARKERBETA888" },
        ])
        .run();
      db.insert(coachWrongVariants)
        .values([
          { exerciseId: exercise.id, variant: "ZQMARKERGAMMA777", category: "wrong_ending" },
          {
            exerciseId: exercise.id,
            variant: "ZQMARKERDELTA666",
            category: "wrong_auxiliary_agreement",
          },
        ])
        .run();

      getCurrentUserMock.mockResolvedValue(baseUser());

      const res = await GET(
        makeRequest(),
        { params: Promise.resolve({ tense: "presente" }) },
        db
      );

      expect(res.status).toBe(200);
      const body = await res.json();
      const serialized = JSON.stringify(body);

      expect(serialized).not.toContain("ZQMARKERALPHA999");
      expect(serialized).not.toContain("ZQMARKERBETA888");
      expect(serialized).not.toContain("ZQMARKERGAMMA777");
      expect(serialized).not.toContain("ZQMARKERDELTA666");
      expect(serialized).not.toMatch(/accepted/i);
      expect(serialized).not.toMatch(/wrong/i);
      expect(serialized).not.toMatch(/variants/i);
    } finally {
      sqlite.close();
    }
  });
});
