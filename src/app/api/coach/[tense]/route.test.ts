import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@/db/schema";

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
