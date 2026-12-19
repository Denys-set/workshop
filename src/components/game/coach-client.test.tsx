// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoachClient } from "./coach-client";
import type { CoachExercisePrompt } from "@/lib/game/coach";

const basePrompt: CoachExercisePrompt = {
  exerciseId: 101,
  type: "single_word",
  person: "1s",
  prompt: "io ___ (parlare)",
};

function renderWithClient(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function mockFetchOnce(body: unknown, ok = true) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok,
    json: async () => body,
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("CoachClient", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("disables the Check button while the input is empty", () => {
    renderWithClient(<CoachClient initial={basePrompt} tense="presente" />);
    expect(screen.getByRole("button", { name: "Check" })).toBeDisabled();
  });

  it("enables the Check button once the input has a value", async () => {
    const user = userEvent.setup();
    renderWithClient(<CoachClient initial={basePrompt} tense="presente" />);
    await user.type(screen.getByRole("textbox"), "parlo");
    expect(screen.getByRole("button", { name: "Check" })).not.toBeDisabled();
  });

  it("renders a verde/check verdict card when the answer is correct", async () => {
    mockFetchOnce({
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
    const user = userEvent.setup();
    renderWithClient(<CoachClient initial={basePrompt} tense="presente" />);
    await user.type(screen.getByRole("textbox"), "parlo");
    await user.click(screen.getByRole("button", { name: "Check" }));

    await waitFor(() => expect(screen.getByText(/bravo/i)).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Continue" })).toBeInTheDocument();
  });

  it.each([
    ["wrong_ending", "wrong ending"],
    ["wrong_stem_irregular", "wrong stem"],
    ["wrong_auxiliary_agreement", "wrong auxiliary agreement"],
    ["typo", "typo"],
    ["other", "other"],
  ])("renders a rosso/X verdict card naming the %s category in plain language", async (category, label) => {
    mockFetchOnce({
      correct: false,
      category,
      revealedAnswer: "ha parlato",
      nextExercise: null,
    });
    const user = userEvent.setup();
    renderWithClient(<CoachClient initial={basePrompt} tense="presente" />);
    await user.type(screen.getByRole("textbox"), "parla");
    await user.click(screen.getByRole("button", { name: "Check" }));

    await waitFor(() =>
      expect(screen.getByText(new RegExp(label, "i"))).toBeInTheDocument()
    );
    expect(screen.getByText("ha parlato")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue" })).toBeInTheDocument();
  });

  it("advances to the next prompt when Continue is clicked and nextExercise is non-null", async () => {
    mockFetchOnce({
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
    const user = userEvent.setup();
    renderWithClient(<CoachClient initial={basePrompt} tense="presente" />);
    await user.type(screen.getByRole("textbox"), "parlo");
    await user.click(screen.getByRole("button", { name: "Check" }));
    await waitFor(() => expect(screen.getByText(/bravo/i)).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(screen.getByText("Lei ___ italiano ogni giorno. (parlare)")).toBeInTheDocument();
    expect(screen.queryByText(/bravo/i)).not.toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Check" })).toBeDisabled();
  });

  it("signals onExhausted when Continue is clicked and nextExercise is null", async () => {
    mockFetchOnce({
      correct: false,
      category: "other",
      revealedAnswer: "ha parlato",
      nextExercise: null,
    });
    const onExhausted = vi.fn();
    const user = userEvent.setup();
    renderWithClient(
      <CoachClient initial={basePrompt} tense="presente" onExhausted={onExhausted} />
    );
    await user.type(screen.getByRole("textbox"), "parla");
    await user.click(screen.getByRole("button", { name: "Check" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Continue" })).toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(onExhausted).toHaveBeenCalledTimes(1);
  });
});
