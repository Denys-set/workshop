"use client";

import { useMutation } from "@tanstack/react-query";
import { Check, Lock, X } from "lucide-react";
import { useState } from "react";
import { Button, Card, Input } from "@/components/ui";
import type { CoachExercisePrompt } from "@/lib/game/coach";
import type { MistakeCategory } from "@/lib/game/coach-classify";

/** Plain-language labels for the starter mistake categories + the "other" fallback (AC-04/AC-05). */
const CATEGORY_LABELS: Record<MistakeCategory, string> = {
  wrong_ending: "wrong ending",
  wrong_stem_irregular: "wrong stem (irregular verb)",
  wrong_auxiliary_agreement: "wrong auxiliary agreement",
  typo: "typo",
  other: "other",
};

/** `CoachAnswerResult` minus the discriminant `kind` — what `submitCoachAnswer` returns on 200. */
interface CoachAnswerVerdict {
  correct: boolean;
  category: MistakeCategory | null;
  revealedAnswer: string | null;
  nextExercise: CoachExercisePrompt | null;
}

interface CoachErrorBody {
  code: string;
  message: string;
}

export function CoachClient({
  initial,
  tense,
  onExhausted,
}: {
  initial: CoachExercisePrompt;
  tense: string;
  onExhausted?: () => void;
}) {
  const [prompt, setPrompt] = useState<CoachExercisePrompt | null>(initial);
  const [answer, setAnswer] = useState("");
  const [verdict, setVerdict] = useState<CoachAnswerVerdict | null>(null);
  const [requestError, setRequestError] = useState<CoachErrorBody | null>(null);

  const mutation = useMutation({
    mutationFn: async (): Promise<CoachAnswerVerdict | CoachErrorBody> => {
      const res = await fetch(`/api/coach/${tense}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exerciseId: prompt!.exerciseId, answer: answer.trim() }),
      });
      const body = await res.json();
      if (!res.ok) return body as CoachErrorBody;
      return body as CoachAnswerVerdict;
    },
    onSuccess: (body) => {
      if ("code" in body) {
        setRequestError(body);
        return;
      }
      setRequestError(null);
      setVerdict(body);
    },
  });

  const handleCheck = () => {
    if (!answer.trim() || !prompt) return;
    mutation.mutate();
  };

  const handleContinue = () => {
    const next = verdict?.nextExercise ?? null;
    setVerdict(null);
    setAnswer("");
    setPrompt(next);
    if (!next) onExhausted?.();
  };

  if (requestError?.code === "coach.tense_locked") {
    return (
      <Card className="text-center">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-ink/10">
          <Lock className="h-5 w-5 text-ink/60" />
        </div>
        <p className="mt-3 font-semibold">This tense isn&apos;t unlocked yet.</p>
      </Card>
    );
  }

  if (requestError?.code === "coach.exercise_not_found") {
    return (
      <Card className="text-center">
        <p className="text-rosso">Couldn&apos;t load this exercise.</p>
      </Card>
    );
  }

  if (verdict) {
    const { correct, category, revealedAnswer } = verdict;
    return (
      <Card className={correct ? "border-verde/40 bg-verde/5" : "border-rosso/40 bg-rosso/5"}>
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-full text-white ${
              correct ? "bg-verde" : "bg-rosso"
            }`}
          >
            {correct ? <Check className="h-6 w-6" /> : <X className="h-6 w-6" />}
          </span>
          <div className="flex-1">
            <p className="font-bold">{correct ? "Bravo!" : "Non proprio…"}</p>
            {!correct && category && (
              <p className="text-sm text-ink/70">
                Mistake: <strong className="text-ink">{CATEGORY_LABELS[category]}</strong>
              </p>
            )}
            {!correct && revealedAnswer && (
              <p className="text-sm text-ink/70">
                Correct form: <strong className="text-ink">{revealedAnswer}</strong>
              </p>
            )}
          </div>
        </div>
        <Button className="mt-4 w-full" onClick={handleContinue}>
          Continue
        </Button>
      </Card>
    );
  }

  if (!prompt) {
    return (
      <Card className="text-center text-ink/50">Practice not available yet.</Card>
    );
  }

  return (
    <Card>
      <p className="text-lg font-semibold">{prompt.prompt}</p>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          handleCheck();
        }}
      >
        <Input
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="Type your answer…"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-label="Your answer"
          disabled={mutation.isPending}
        />
        <Button type="submit" disabled={!answer.trim() || mutation.isPending}>
          Check
        </Button>
      </form>
    </Card>
  );
}
