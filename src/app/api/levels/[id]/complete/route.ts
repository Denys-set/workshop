import { NextResponse } from "next/server";
import { conjugateVerb } from "@/lib/conjugation";
import type { Mood, Person, Tense } from "@/lib/conjugation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { evaluateAchievements } from "@/lib/game/achievements";
import { entryById, getLevel, loadVerbEntries } from "@/lib/game/data";
import { gradeAnswer } from "@/lib/game/answer";
import { applyAnswersSrs, applyRunResult, type GradedAnswer } from "@/lib/game/persist";
import { scoreRun } from "@/lib/game/scoring";
import { parseSettings } from "@/lib/validation";

interface SubmittedAnswer {
  verbId: number;
  mood: Mood;
  tense: Tense;
  person: Person;
  input: string;
  ms?: number;
}

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const level = getLevel(Number(params.id));
  if (!level) return NextResponse.json({ error: "not found" }, { status: 404 });

  const body = (await req.json().catch(() => null)) as { answers?: SubmittedAnswer[] } | null;
  const answers = body?.answers;
  if (!Array.isArray(answers) || answers.length === 0) {
    return NextResponse.json({ error: "no answers" }, { status: 400 });
  }

  const settings = parseSettings(user.settings);
  const byId = entryById(loadVerbEntries());

  // Authoritative re-grade: recompute the expected form and grade the player's ACTUAL input.
  // A tampered client cannot claim a score it didn't earn.
  const graded: GradedAnswer[] = [];
  const events: { correct: boolean; ms?: number }[] = [];
  for (const a of answers) {
    const entry = byId.get(a.verbId);
    if (!entry) continue;
    const expected = conjugateVerb(
      entry.verb,
      { mood: a.mood, tense: a.tense, person: a.person },
      entry.stored
    );
    if (!expected) continue;
    const { correct } = gradeAnswer(expected, a.input ?? "", { strict: settings.accentStrict });
    graded.push({ verbId: a.verbId, mood: a.mood, tense: a.tense, person: a.person, correct });
    events.push({ correct, ms: a.ms });
  }

  if (graded.length === 0) {
    return NextResponse.json({ error: "no valid answers" }, { status: 400 });
  }

  const now = new Date();
  const startHearts = level.tense === "mixed" ? 3 : 5;
  const result = scoreRun(events, startHearts);

  applyAnswersSrs(user.id, graded, now);
  const applied = applyRunResult(user, level.id, result, now);
  const unlocked = evaluateAchievements(user.id, now);

  return NextResponse.json({ result, applied, unlocked });
}
