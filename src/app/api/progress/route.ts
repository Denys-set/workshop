import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { conjugateVerb, type Mood, type Person, type Tense } from "@/lib/conjugation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { evaluateAchievements } from "@/lib/game/achievements";
import { gradeAnswer } from "@/lib/game/answer";
import { entryById, loadVerbEntries } from "@/lib/game/data";
import { applyAnswersSrs, type GradedAnswer } from "@/lib/game/persist";
import { updateStreak } from "@/lib/game/progression";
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

/** Re-grade answers and apply SRS (used by the mistake-review deck — no level result). */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { answers?: SubmittedAnswer[] } | null;
  const answers = body?.answers;
  if (!Array.isArray(answers) || answers.length === 0) {
    return NextResponse.json({ error: "no answers" }, { status: 400 });
  }

  const settings = parseSettings(user.settings);
  const byId = entryById(loadVerbEntries());

  const graded: GradedAnswer[] = [];
  const events: { correct: boolean; ms?: number }[] = [];
  for (const a of answers) {
    const entry = byId.get(a.verbId);
    if (!entry) continue;
    const expected = conjugateVerb(entry.verb, { mood: a.mood, tense: a.tense, person: a.person }, entry.stored);
    if (!expected) continue;
    const { correct } = gradeAnswer(expected, a.input ?? "", { strict: settings.accentStrict });
    graded.push({ verbId: a.verbId, mood: a.mood, tense: a.tense, person: a.person, correct });
    events.push({ correct, ms: a.ms });
  }
  if (graded.length === 0) {
    return NextResponse.json({ error: "no valid answers" }, { status: 400 });
  }

  const now = new Date();
  const result = scoreRun(events, 99); // review mode: no hearts limit
  applyAnswersSrs(user.id, graded, now);

  const streak = updateStreak(user.lastPlayedAt, user.streakCount, now);
  db.update(users)
    .set({ xp: user.xp + result.xpEarned, streakCount: streak, lastPlayedAt: now.toISOString() })
    .where(eq(users.id, user.id))
    .run();
  const unlocked = evaluateAchievements(user.id, now);

  return NextResponse.json({ result, unlocked });
}
