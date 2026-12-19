"use client";

import { useQuery } from "@tanstack/react-query";
import confetti from "canvas-confetti";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Card } from "@/components/ui";
import type { Question } from "@/lib/game/question";
import { usePlayStore, type PlaySettings } from "@/lib/game/store";
import type { GrammarContent } from "@/lib/game/grammar";
import { Feedback } from "./feedback";
import { GrammarIntro } from "./grammar-intro";
import { Hud } from "./hud";
import { QuestionCard } from "./question-card";
import { Results, type ServerResult } from "./results";

interface SessionData {
  level?: { id: number; title: string };
  grammar?: GrammarContent | null;
  questions: Question[];
  hearts: number;
}

export function PlayClient({
  sessionUrl,
  completeUrl,
  settings,
  backHref = "/map",
  emptyMessage,
}: {
  sessionUrl: string;
  completeUrl: string;
  settings: PlaySettings;
  backHref?: string;
  emptyMessage?: string;
}) {
  const [runKey, setRunKey] = useState(0);
  const [serverResult, setServerResult] = useState<ServerResult | null>(null);
  const [introDone, setIntroDone] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const submittedRef = useRef(false);

  const init = usePlayStore((s) => s.init);
  const reset = usePlayStore((s) => s.reset);
  const status = usePlayStore((s) => s.status);
  const feedback = usePlayStore((s) => s.feedback);
  const index = usePlayStore((s) => s.index);
  const questions = usePlayStore((s) => s.questions);
  const combo = usePlayStore((s) => s.run.combo);

  const { data, isLoading, isError } = useQuery<SessionData>({
    queryKey: ["session", sessionUrl, runKey],
    queryFn: async () => {
      const res = await fetch(sessionUrl);
      if (!res.ok) throw new Error("Failed to load level");
      return res.json();
    },
    refetchOnWindowFocus: false,
  });

  // Reset the global run state when leaving the play screen, so a finished run never bleeds
  // into the next mount (which could briefly show a stale "finished" state).
  useEffect(() => {
    return () => reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Init the run when a fresh session arrives.
  useEffect(() => {
    if (data) {
      init({ levelId: data.level?.id ?? 0, questions: data.questions, hearts: data.hearts, settings });
      submittedRef.current = false;
      setServerResult(null);
      setSaveFailed(false);
      // Show the grammar briefing on the first play; skip it on "play again".
      setIntroDone(!(data.grammar && runKey === 0));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // Small confetti burst each time the combo crosses a multiple of 5.
  useEffect(() => {
    if (settings.reducedMotion) return;
    if (combo > 0 && combo % 5 === 0) {
      confetti({ particleCount: 40, spread: 60, origin: { y: 0.4 }, disableForReducedMotion: true });
    }
  }, [combo, settings.reducedMotion]);

  // Flush answers to the authoritative /complete endpoint. Resilient: a failure shows a retry
  // rather than hanging on "Saving…".
  const submitRun = useCallback(async () => {
    setSaveFailed(false);
    const { answers, status: st } = usePlayStore.getState();
    try {
      const res = await fetch(completeUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      if (!res.ok) throw new Error(`save failed: ${res.status}`);
      const data: ServerResult = await res.json();
      if (!data?.result) throw new Error("bad response");
      setServerResult(data);
      if (!settings.reducedMotion && st === "won" && data.result.stars >= 2) {
        confetti({ particleCount: 160, spread: 100, origin: { y: 0.5 }, disableForReducedMotion: true });
      }
    } catch (e) {
      console.error(e);
      setSaveFailed(true);
    }
  }, [completeUrl, settings.reducedMotion]);

  // On finish: submit exactly once.
  useEffect(() => {
    if ((status === "won" || status === "lost") && !submittedRef.current) {
      submittedRef.current = true;
      void submitRun();
    }
  }, [status, submitRun]);

  const retry = () => {
    reset();
    setServerResult(null);
    setSaveFailed(false);
    setRunKey((k) => k + 1);
  };

  if (isLoading) {
    return <Shell backHref={backHref}><p className="text-center text-ink/50">Loading level…</p></Shell>;
  }
  if (isError) {
    return (
      <Shell backHref={backHref}>
        <Card className="text-center">
          <p className="text-rosso">Couldn&apos;t load this level.</p>
          <Link href={backHref} className="mt-4 inline-block">
            <Button variant="outline">Back to map</Button>
          </Link>
        </Card>
      </Shell>
    );
  }

  if (data && data.questions.length === 0) {
    return (
      <Shell backHref={backHref}>
        <Card className="text-center">
          <p className="text-lg font-semibold">{emptyMessage ?? "Nothing to practice right now 🎉"}</p>
          <Link href={backHref} className="mt-4 inline-block">
            <Button variant="outline">Back</Button>
          </Link>
        </Card>
      </Shell>
    );
  }

  const finished = status === "won" || status === "lost";
  const showIntro = !finished && !introDone && !!data?.grammar;

  return (
    <Shell backHref={backHref}>
      {!finished && !showIntro && <Hud />}
      {showIntro ? (
        <GrammarIntro
          grammar={data!.grammar!}
          sound={settings.sound}
          ttsRate={settings.ttsRate}
          onStart={() => setIntroDone(true)}
        />
      ) : finished ? (
        serverResult ? (
          <Results data={serverResult} won={status === "won"} onRetry={retry} />
        ) : saveFailed ? (
          <Card className="text-center">
            <p className="text-rosso">Couldn&apos;t save your result.</p>
            <div className="mt-4 flex justify-center gap-2">
              <Button variant="outline" onClick={() => void submitRun()}>Retry</Button>
              <Link href={backHref}><Button>Back to map</Button></Link>
            </div>
          </Card>
        ) : (
          <Card className="text-center text-ink/50">Saving your progress…</Card>
        )
      ) : feedback ? (
        <Feedback />
      ) : (
        questions[index] && <QuestionCard question={questions[index]} />
      )}
    </Shell>
  );
}

function Shell({ children, backHref }: { children: React.ReactNode; backHref: string }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-5 py-10">
      <div className="mb-4 flex justify-between text-sm">
        <Link href={backHref} className="text-ink/50 hover:text-ink">
          ← Back
        </Link>
      </div>
      {children}
    </main>
  );
}
