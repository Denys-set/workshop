// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { User } from "@/db/schema";

function renderWithClient(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const { requireUserMock, getCoachContentMock, notFoundMock, dbGetMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  getCoachContentMock: vi.fn(),
  notFoundMock: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  dbGetMock: vi.fn(),
}));

vi.mock("@/lib/auth/current-user", () => ({
  requireUser: requireUserMock,
}));

vi.mock("@/lib/game/coach", () => ({
  getCoachContent: getCoachContentMock,
}));

vi.mock("next/navigation", () => ({
  notFound: notFoundMock,
}));

vi.mock("@/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          get: dbGetMock,
        }),
      }),
    }),
  },
}));

import CoachTensePage from "./page";

function baseUser(): User {
  return {
    id: 1,
    username: "tester",
    passwordHash: "x",
    xp: 0,
    hearts: 5,
    streakCount: 0,
    lastPlayedAt: null,
    settings: "{}",
    createdAt: new Date().toISOString(),
  } as unknown as User;
}

const grammar = {
  title: "Presente · regular -are",
  intro: "Drop -are from the infinitive and add the present-tense endings.",
  rules: ["io -o · tu -i · lui/lei -a"],
  examples: [{ it: "io parlo", en: "I speak" }],
};

describe("CoachTensePage (SCR-02)", () => {
  afterEach(() => {
    cleanup();
    requireUserMock.mockReset();
    getCoachContentMock.mockReset();
    notFoundMock.mockClear();
    dbGetMock.mockReset();
  });

  it("renders the locked state (Lock icon + unlock hint), no rule or exercise content", async () => {
    requireUserMock.mockResolvedValue(baseUser());
    getCoachContentMock.mockReturnValue({ kind: "locked", unlocksAtLevelId: 7 });
    dbGetMock.mockReturnValue({ id: 7, title: "Level 7 · Futuro semplice", order: 7 });

    const ui = await CoachTensePage({ params: Promise.resolve({ tense: "futuro_semplice" }) });
    render(ui);

    expect(screen.getByText(/isn't unlocked yet/i)).toBeInTheDocument();
    expect(screen.getByText(/Level 7 · Futuro semplice/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /back to coach list/i })).toBeInTheDocument();

    expect(screen.queryByText(grammar.title)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/your answer/i)).not.toBeInTheDocument();
  });

  it("calls notFound() for an unknown tense", async () => {
    requireUserMock.mockResolvedValue(baseUser());
    getCoachContentMock.mockReturnValue({ kind: "not_found" });

    await expect(
      CoachTensePage({ params: Promise.resolve({ tense: "bogus" }) })
    ).rejects.toThrow("NEXT_NOT_FOUND");

    expect(notFoundMock).toHaveBeenCalled();
  });

  it("renders the rule explanation and mounts CoachClient when practiceAvailable is true", async () => {
    requireUserMock.mockResolvedValue(baseUser());
    getCoachContentMock.mockReturnValue({
      kind: "ok",
      tense: "presente",
      grammar,
      practiceAvailable: true,
      nextExercise: {
        exerciseId: 101,
        type: "single_word",
        person: "1s",
        prompt: "io ___ (parlare)",
      },
    });

    const ui = await CoachTensePage({ params: Promise.resolve({ tense: "presente" }) });
    renderWithClient(ui);

    expect(screen.getByText(grammar.title)).toBeInTheDocument();
    expect(screen.getByText(grammar.intro)).toBeInTheDocument();
    // Only CoachClient renders an answer Input.
    expect(screen.getByLabelText(/your answer/i)).toBeInTheDocument();
    expect(screen.queryByText(/not available yet/i)).not.toBeInTheDocument();
  });

  it("renders the rule explanation and a 'not available yet' card when practiceAvailable is false", async () => {
    requireUserMock.mockResolvedValue(baseUser());
    getCoachContentMock.mockReturnValue({
      kind: "ok",
      tense: "presente",
      grammar,
      practiceAvailable: false,
      nextExercise: null,
    });

    const ui = await CoachTensePage({ params: Promise.resolve({ tense: "presente" }) });
    render(ui);

    expect(screen.getByText(grammar.title)).toBeInTheDocument();
    expect(screen.getByText(/not available yet/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/your answer/i)).not.toBeInTheDocument();
  });
});
