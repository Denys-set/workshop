import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loadProgressMap, loadVerbEntries } from "@/lib/game/data";
import { generateQuestion } from "@/lib/game/question";
import { buildPool } from "@/lib/game/sampler";
import { rngFromString, todayKey } from "@/lib/game/seed-rng";
import { parseSettings } from "@/lib/validation";

/** The daily challenge: the same mixed set all day (seeded by the date), weighted to due items. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const settings = parseSettings(user.settings);
  const entries = loadVerbEntries();
  const progress = loadProgressMap(user.id);
  const rng = rngFromString(`${user.id}-${todayKey()}`);

  const pool = buildPool(
    entries,
    { mood: "indicativo", tense: "mixed", verbGroup: "mixed" },
    progress,
    { now: new Date(), count: settings.questionsPerRun, rng }
  );

  const questions = pool
    .map((item) => generateQuestion(item, "type", rng))
    .filter((q): q is NonNullable<typeof q> => q !== null);

  return NextResponse.json({
    level: { id: 0, title: "Daily Challenge" },
    questions,
    hearts: 5,
  });
}
