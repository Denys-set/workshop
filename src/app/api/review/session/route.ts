import { and, asc, desc, eq, lt } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { userProgress } from "@/db/schema";
import { moodForTense, type Person, type Tense } from "@/lib/conjugation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { entryById, loadVerbEntries } from "@/lib/game/data";
import { generateQuestion } from "@/lib/game/question";
import { parseSettings } from "@/lib/validation";

/** The mistake-review deck: the player's weakest items (most wrong / lowest mastery) first. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const settings = parseSettings(user.settings);
  const byId = entryById(loadVerbEntries());

  // Weakest items: not yet mastered, ordered by wrong count then low mastery.
  const rows = db
    .select()
    .from(userProgress)
    .where(and(eq(userProgress.userId, user.id), lt(userProgress.mastery, 5)))
    .orderBy(desc(userProgress.wrongCount), asc(userProgress.mastery))
    .limit(settings.questionsPerRun)
    .all();

  const questions = rows
    .map((r) => {
      const entry = byId.get(r.verbId);
      if (!entry) return null;
      const tense = r.tense as Tense;
      return generateQuestion(
        { entry, mood: moodForTense(tense), tense, person: r.person as Person },
        "type"
      );
    })
    .filter((q): q is NonNullable<typeof q> => q !== null);

  return NextResponse.json({ level: { id: 0, title: "Review" }, questions, hearts: 99 });
}
