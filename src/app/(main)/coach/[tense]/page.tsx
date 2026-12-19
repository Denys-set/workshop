import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { db } from "@/db";
import { gameLevels } from "@/db/schema";
import { AppHeader } from "@/components/app-header";
import { Button, Card } from "@/components/ui";
import { CoachClient } from "@/components/game/coach-client";
import { requireUser } from "@/lib/auth/current-user";
import { getCoachContent } from "@/lib/game/coach";
import type { GrammarContent } from "@/lib/game/grammar";

/**
 * SCR-02 — Coach session (`/coach/[tense]`): server component, no client fetch for the initial
 * load (AC-01). Composes T4's `getCoachContent` into the three states screens.md §SCR-02
 * documents — locked, not_found (404), and ok (rule always + exercise widget or the
 * not-yet-available card) — and mounts T10's `CoachClient` for the default state.
 */
export default async function CoachTensePage({
  params,
}: {
  params: Promise<{ tense: string }>;
}) {
  const { tense } = await params;
  const user = await requireUser();
  const content = getCoachContent(tense, user);

  if (content.kind === "not_found") {
    notFound();
  }

  if (content.kind === "locked") {
    const unlockLevel = db
      .select()
      .from(gameLevels)
      .where(eq(gameLevels.id, content.unlocksAtLevelId))
      .get();

    return (
      <>
        <AppHeader user={user} />
        <main className="mx-auto max-w-3xl px-5 py-6">
          <Card className="text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-ink/10">
              <Lock className="h-5 w-5 text-ink/60" />
            </div>
            <p className="mt-3 font-semibold">
              This tense isn&apos;t unlocked yet.
              {unlockLevel ? ` Reach ${unlockLevel.title} to unlock it.` : null}
            </p>
            <Link href="/coach">
              <Button className="mt-4">Back to coach list</Button>
            </Link>
          </Card>
        </main>
      </>
    );
  }

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl px-5 py-6 space-y-4">
        <RuleCard grammar={content.grammar} />
        {content.practiceAvailable && content.nextExercise ? (
          <CoachClient initial={content.nextExercise} tense={tense} />
        ) : (
          <Card className="text-center text-ink/50">Practice not available yet.</Card>
        )}
      </main>
    </>
  );
}

/**
 * AC-01/AC-07 — the rule-explanation `Card`, matching `grammar-intro.tsx`'s layout exactly (same
 * keyed `grammar.ts` content as the per-level intro), minus the "Start" button that only makes
 * sense in the per-level flow.
 */
function RuleCard({ grammar }: { grammar: GrammarContent }) {
  return (
    <Card>
      <h2 className="text-xl font-black">{grammar.title}</h2>
      <p className="text-ink/70">{grammar.intro}</p>

      <div className="mt-4 space-y-1.5 rounded-xl bg-ink/5 p-4">
        {grammar.rules.map((r, i) => (
          <p key={i} className="font-mono text-sm text-ink/80">
            {r}
          </p>
        ))}
      </div>

      <div className="mt-4 space-y-2">
        <p className="text-xs font-bold uppercase tracking-widest text-ink/40">Examples</p>
        {grammar.examples.map((ex, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="font-semibold">{ex.it}</span>
            <span className="text-sm text-ink/50">— {ex.en}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}
