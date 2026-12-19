import { beforeEach, describe, expect, it, vi } from "vitest";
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
      params: { tense: "presente" },
    });

    expect(res.status).toBe(401);
  });

  it("returns 400 coach.invalid_request when answer is missing", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser);

    const res = await POST(makeRequest({ exerciseId: 1 }), {
      params: { tense: "presente" },
    });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.code).toBe("coach.invalid_request");
  });

  it("returns 400 coach.invalid_request when answer is empty", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser);

    const res = await POST(makeRequest({ exerciseId: 1, answer: "" }), {
      params: { tense: "presente" },
    });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.code).toBe("coach.invalid_request");
  });

  it("returns 403 coach.tense_locked when gradeCoachAnswer reports locked", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser);
    vi.mocked(gradeCoachAnswer).mockReturnValue({ kind: "locked", unlocksAtLevelId: 7 });

    const res = await POST(makeRequest({ exerciseId: 1, answer: "parlo" }), {
      params: { tense: "presente" },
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
      params: { tense: "presente" },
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
      params: { tense: "presente" },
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
      params: { tense: "passato_prossimo" },
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.correct).toBe(false);
    expect(body.category).toBe("wrong_auxiliary_agreement");
    expect(body.revealedAnswer).toBe("ha parlato");
  });
});
