import { eq } from "drizzle-orm";
import Link from "next/link";
import { Lock } from "lucide-react";
import { db } from "@/db";
import { levelResults, type GameLevel } from "@/db/schema";
import { AppHeader } from "@/components/app-header";
import { Badge, Card } from "@/components/ui";
import { getAllLevels } from "@/lib/game/data";
import { isLevelUnlocked } from "@/lib/game/progression";
import { TENSE_LABELS, type Tense } from "@/lib/conjugation/types";

/** The game's fixed 8-tense vocabulary (contracts/openapi.yaml `Tense` enum) — always rendered. */
export const ALL_COACH_TENSES: Tense[] = [
  "presente",
  "imperfetto",
  "passato_remoto",
  "futuro_semplice",
  "passato_prossimo",
  "condizionale_presente",
  "congiuntivo_presente",
  "congiuntivo_imperfetto",
];

export interface CoachTenseRow {
  tense: Tense;
  label: string;
  unlocked: boolean;
  /** The unlocking level's title, or null when the tense is already unlocked. */
  unlockHint: string | null;
}

/**
 * Pure logic for SCR-01 (AC-06, list-screen half): all 8 fixed tenses always render.
 * A tense is unlocked once its earliest `game_levels` row is unlocked — same rule and same
 * source of truth as `isLevelUnlocked` in src/app/map/page.tsx, rolled up from level to tense.
 */
export function buildCoachTenseRows(
  levels: GameLevel[],
  starsByLevel: Map<number, number>,
  userXp: number
): CoachTenseRow[] {
  const sorted = [...levels].sort((a, b) => a.order - b.order);

  const earliestByTense = new Map<string, { level: GameLevel; unlocked: boolean }>();
  let prevStars = 1; // level 1 has no predecessor gate
  for (const lvl of sorted) {
    const unlocked = isLevelUnlocked(lvl, userXp, prevStars);
    if (!earliestByTense.has(lvl.tense)) {
      earliestByTense.set(lvl.tense, { level: lvl, unlocked });
    }
    prevStars = starsByLevel.get(lvl.id) ?? 0;
  }

  return ALL_COACH_TENSES.map((tense) => {
    const entry = earliestByTense.get(tense);
    const unlocked = entry?.unlocked ?? false;
    return {
      tense,
      label: TENSE_LABELS[tense],
      unlocked,
      unlockHint: unlocked ? null : (entry?.level.title ?? null),
    };
  });
}

export default async function CoachPage() {
  // Lazily imported so this module can be imported for its pure helpers (buildCoachTenseRows)
  // without pulling in React's server-only `cache()` at module-load time.
  const { requireUser } = await import("@/lib/auth/current-user");
  const user = await requireUser();
  const levels = getAllLevels();
  const results = db.select().from(levelResults).where(eq(levelResults.userId, user.id)).all();
  const starsByLevel = new Map(results.map((r) => [r.levelId, r.stars]));

  const rows = buildCoachTenseRows(levels, starsByLevel, user.xp);

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl px-5 py-6">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-ink/50">
          Grammar coach
        </h2>
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.tense}>
              <TenseRow row={row} />
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}

function TenseRow({ row }: { row: CoachTenseRow }) {
  const body = (
    <Card
      className={`flex items-center justify-between gap-3 ${
        row.unlocked
          ? "transition hover:-translate-y-0.5 hover:shadow-md"
          : "border-ink/5 bg-ink/5 opacity-70"
      }`}
    >
      <p className="font-bold">{row.label}</p>
      {!row.unlocked && (
        <Badge className="flex items-center gap-1">
          <Lock className="h-3 w-3" />
          Unlocks at {row.unlockHint}
        </Badge>
      )}
    </Card>
  );

  if (!row.unlocked) return body;
  return (
    <Link href={`/coach/${row.tense}`} aria-label={`Open ${row.label} coach`}>
      {body}
    </Link>
  );
}
