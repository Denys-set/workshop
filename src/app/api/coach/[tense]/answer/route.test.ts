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
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/current-user";
import { gradeCoachAnswer } from "@/lib/game/coach";
import { POST } from "./route";

vi.mock("@/lib/auth/current-user", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/lib/game/coach", () => ({
  gradeCoachAnswer: vi.fn(),
}));

const mockUser = { id: 1, xp: 0 } as never;

function makeRequest(body: unknown): Request {
  return {
    json: async () => body,
  } as unknown as Request;
}

describe("POST /api/coach/[tense]/answer", () => {
  beforeEach(() => {
    vi.mocked(getCurrentUser).mockReset();
    vi.mocked(gradeCoachAnswer).mockReset();
  });

  it("returns 401 when there is no session", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);

    const res = await POST(makeRequest({ exerciseId: 1, answer: "parlo" }), {
      params: Promise.resolve({ tense: "presente" }),
    });

    expect(res.status).toBe(401);
  });

  it("returns 400 coach.invalid_request when answer is missing", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser);

    const res = await POST(makeRequest({ exerciseId: 1 }), {
      params: Promise.resolve({ tense: "presente" }),
    });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.code).toBe("coach.invalid_request");
  });

  it("returns 400 coach.invalid_request when answer is empty", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser);

    const res = await POST(makeRequest({ exerciseId: 1, answer: "" }), {
      params: Promise.resolve({ tense: "presente" }),
    });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.code).toBe("coach.invalid_request");
  });

  it("returns 403 coach.tense_locked when gradeCoachAnswer reports locked", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser);
    vi.mocked(gradeCoachAnswer).mockReturnValue({ kind: "locked", unlocksAtLevelId: 7 });

    const res = await POST(makeRequest({ exerciseId: 1, answer: "parlo" }), {
      params: Promise.resolve({ tense: "presente" }),
    });

    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.code).toBe("coach.tense_locked");
    expect(body.details).toEqual({ unlocksAtLevelId: 7 });
  });

  it("returns 404 coach.exercise_not_found when gradeCoachAnswer reports not_found", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser);
    vi.mocked(gradeCoachAnswer).mockReturnValue({ kind: "not_found" });

    const res = await POST(makeRequest({ exerciseId: 999, answer: "parlo" }), {
      params: Promise.resolve({ tense: "presente" }),
    });

    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.code).toBe("coach.exercise_not_found");
  });

  it("returns 200 with CoachAnswerResult shape when correct", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser);
    vi.mocked(gradeCoachAnswer).mockReturnValue({
      kind: "ok",
      correct: true,
      category: null,
      revealedAnswer: null,
      nextExercise: {
        exerciseId: 102,
        type: "full_sentence",
        person: "3s",
        prompt: "Lei ___ italiano ogni giorno. (parlare)",
      },
    });

    const res = await POST(makeRequest({ exerciseId: 101, answer: "parlo" }), {
      params: Promise.resolve({ tense: "presente" }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      correct: true,
      category: null,
      revealedAnswer: null,
      nextExercise: {
        exerciseId: 102,
        type: "full_sentence",
        person: "3s",
        prompt: "Lei ___ italiano ogni giorno. (parlare)",
      },
    });
  });

  it("returns 200 with category + revealedAnswer present when wrong", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser);
    vi.mocked(gradeCoachAnswer).mockReturnValue({
      kind: "ok",
      correct: false,
      category: "wrong_auxiliary_agreement",
      revealedAnswer: "ha parlato",
      nextExercise: null,
    });

    const res = await POST(makeRequest({ exerciseId: 101, answer: "ho parlato" }), {
      params: Promise.resolve({ tense: "passato_prossimo" }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.correct).toBe(false);
    expect(body.category).toBe("wrong_auxiliary_agreement");
    expect(body.revealedAnswer).toBe("ha parlato");
  });
});

/**
 * T8 — response-shape contract test (ADR-0002, sad.md §10 QG-2): proves the route never
 * serializes raw accepted/wrong-variant data, by exercising the REAL T5 `gradeCoachAnswer`
 * against a real seeded in-memory sqlite db. The file-level `vi.mock("@/lib/game/coach", ...)`
 * above is global to this test file, so this points the existing mock's implementation at the
 * real, unmocked function (`vi.importActual`) for each test instead of unmocking/resetting
 * modules mid-file (which would corrupt the other, already-mocked tests above).
 *
 * Note: `db` is only forwarded from POST to `gradeCoachAnswer` when the route is called with an
 * explicit third argument (see `route.ts`) — left out, POST calls `gradeCoachAnswer` with exactly
 * the same four arguments the mocked tests above already exercise, so passing a real db here is
 * additive and doesn't change any other test's call shape.
 */
describe("POST /api/coach/[tense]/answer — no-leak contract (T8)", () => {
  afterEach(() => {
    vi.mocked(gradeCoachAnswer).mockReset();
    vi.mocked(getCurrentUser).mockReset();
  });

  function freshDb() {
    const sqlite = new Database(":memory:");
    sqlite.pragma("foreign_keys = ON");
    const db = drizzle(sqlite, { schema });
    migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
    return { sqlite, db };
  }

  function seedPresenteExercise(db: ReturnType<typeof freshDb>["db"]) {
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
    return exercise;
  }

  async function useRealGradeCoachAnswer() {
    const actual = await vi.importActual<typeof import("@/lib/game/coach")>(
      "@/lib/game/coach"
    );
    return actual.gradeCoachAnswer;
  }

  it("never leaks accepted/wrong-variant data when the answer is correct (AC-02, QG-2)", async () => {
    const { sqlite, db } = freshDb();
    try {
      const exercise = seedPresenteExercise(db);
      const actualGradeCoachAnswer = await useRealGradeCoachAnswer();
      vi.mocked(gradeCoachAnswer).mockImplementation((tense, exerciseId, answer, user) =>
        actualGradeCoachAnswer(tense, exerciseId, answer, user, db)
      );
      vi.mocked(getCurrentUser).mockResolvedValue(mockUser);

      const res = await POST(
        makeRequest({ exerciseId: exercise.id, answer: "ZQMARKERALPHA999" }),
        { params: Promise.resolve({ tense: "presente" }) }
      );

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.correct).toBe(true);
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

  it("never leaks accepted/wrong-variant data on a wrong answer matching a starter category (AC-02, QG-2)", async () => {
    const { sqlite, db } = freshDb();
    try {
      const exercise = seedPresenteExercise(db);
      const actualGradeCoachAnswer = await useRealGradeCoachAnswer();
      vi.mocked(gradeCoachAnswer).mockImplementation((tense, exerciseId, answer, user) =>
        actualGradeCoachAnswer(tense, exerciseId, answer, user, db)
      );
      vi.mocked(getCurrentUser).mockResolvedValue(mockUser);

      const res = await POST(
        makeRequest({ exerciseId: exercise.id, answer: "ZQMARKERGAMMA777" }),
        { params: Promise.resolve({ tense: "presente" }) }
      );

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.correct).toBe(false);
      expect(body.category).toBe("wrong_ending");
      expect(body.revealedAnswer).toBe("ZQMARKERALPHA999");

      const serialized = JSON.stringify(body);
      expect(serialized).not.toContain("ZQMARKERGAMMA777");
      expect(serialized).not.toContain("ZQMARKERDELTA666");
      // The *other* accepted variant must never leak, even though one accepted string legitimately does.
      expect(serialized).not.toContain("ZQMARKERBETA888");
      expect(serialized).not.toMatch(/accepted/i);
      // `category: "wrong_ending"` legitimately contains the substring "wrong" (it's the AC-04
      // label contract, not a leak) — assert the full variant LISTS are absent instead.
      expect(serialized).not.toMatch(/variants/i);
      expect(serialized).not.toMatch(/"variant"/i);
      expect(Object.keys(body).sort()).toEqual(
        ["category", "correct", "nextExercise", "revealedAnswer"].sort()
      );
    } finally {
      sqlite.close();
    }
  });

  it("never leaks accepted/wrong-variant data on a wrong answer falling back to 'other' (AC-02, QG-2)", async () => {
    const { sqlite, db } = freshDb();
    try {
      const exercise = seedPresenteExercise(db);
      const actualGradeCoachAnswer = await useRealGradeCoachAnswer();
      vi.mocked(gradeCoachAnswer).mockImplementation((tense, exerciseId, answer, user) =>
        actualGradeCoachAnswer(tense, exerciseId, answer, user, db)
      );
      vi.mocked(getCurrentUser).mockResolvedValue(mockUser);

      const res = await POST(makeRequest({ exerciseId: exercise.id, answer: "xyz-nope" }), {
        params: Promise.resolve({ tense: "presente" }),
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.correct).toBe(false);
      expect(body.category).toBe("other");
      expect(body.revealedAnswer).toBe("ZQMARKERALPHA999");

      const serialized = JSON.stringify(body);
      expect(serialized).not.toContain("ZQMARKERGAMMA777");
      expect(serialized).not.toContain("ZQMARKERDELTA666");
      expect(serialized).not.toContain("ZQMARKERBETA888");
      expect(serialized).not.toMatch(/accepted/i);
      expect(serialized).not.toMatch(/wrong/i);
      expect(serialized).not.toMatch(/variants/i);
      expect(serialized).not.toMatch(/"variant"/i);
      expect(Object.keys(body).sort()).toEqual(
        ["category", "correct", "nextExercise", "revealedAnswer"].sort()
      );
    } finally {
      sqlite.close();
    }
  });
});
