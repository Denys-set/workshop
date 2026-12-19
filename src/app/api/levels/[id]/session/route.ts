import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { levelResults } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getAllLevels, getLevel, loadProgressMap, loadVerbEntries } from "@/lib/game/data";
import { getGrammar } from "@/lib/game/grammar";
import { isLevelUnlocked } from "@/lib/game/progression";
import { generateQuestion, type QuestionKind } from "@/lib/game/question";
import { buildPool } from "@/lib/game/sampler";
import { parseSettings } from "@/lib/validation";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const level = getLevel(Number(params.id));
  if (!level) return NextResponse.json({ error: "not found" }, { status: 404 });

  // Enforce the unlock gate server-side (not just in the map UI).
  let prevStars = 1;
  if (level.order > 1) {
    const prev = getAllLevels().find((l) => l.order === level.order - 1);
    prevStars = prev
      ? db
          .select()
          .from(levelResults)
          .where(and(eq(levelResults.userId, user.id), eq(levelResults.levelId, prev.id)))
          .get()?.stars ?? 0
      : 0;
  }
  if (!isLevelUnlocked(level, user.xp, prevStars)) {
    return NextResponse.json({ error: "locked" }, { status: 403 });
  }

  const settings = parseSettings(user.settings);
  const entries = loadVerbEntries();
  const progress = loadProgressMap(user.id);

  const pool = buildPool(
    entries,
    { mood: level.mood, tense: level.tense, verbGroup: level.verbGroup },
    progress,
    { now: new Date(), count: settings.questionsPerRun }
  );

  const questions = pool
    .map((item) => generateQuestion(item, level.mode as QuestionKind))
    .filter((q): q is NonNullable<typeof q> => q !== null);

  // The BOSS level is harder: fewer hearts.
  const hearts = level.tense === "mixed" ? 3 : 5;

  return NextResponse.json({
    level: { id: level.id, title: level.title, tense: level.tense, mood: level.mood, mode: level.mode },
    grammar: getGrammar(level),
    questions,
    hearts,
  });
}
