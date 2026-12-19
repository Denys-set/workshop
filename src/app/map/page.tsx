import { eq } from "drizzle-orm";
import Link from "next/link";
import { CalendarCheck, Sparkles } from "lucide-react";
import { db } from "@/db";
import { levelResults } from "@/db/schema";
import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui";
import { MapView, type MapLevel } from "@/components/map/map-view";
import { requireUser } from "@/lib/auth/current-user";
import { getAllLevels } from "@/lib/game/data";
import { isLevelUnlocked } from "@/lib/game/progression";
import { todayKey } from "@/lib/game/seed-rng";

export default async function MapPage() {
  const user = await requireUser();
  const levels = getAllLevels();
  const results = db.select().from(levelResults).where(eq(levelResults.userId, user.id)).all();
  const starsByLevel = new Map(results.map((r) => [r.levelId, r.stars]));

  // Walk levels in order, tracking the previous level's stars for unlock gating.
  let prevStars = 1; // level 1 has no predecessor gate
  let nextAssigned = false;
  const mapLevels: MapLevel[] = levels.map((lvl) => {
    const stars = starsByLevel.get(lvl.id) ?? 0;
    const unlocked = isLevelUnlocked(lvl, user.xp, prevStars);
    const isNext = unlocked && stars === 0 && !nextAssigned;
    if (isNext) nextAssigned = true;
    prevStars = stars;
    return {
      id: lvl.id, order: lvl.order, title: lvl.title, description: lvl.description,
      requiredXp: lvl.requiredXp, unlocked, stars, isNext,
    };
  });

  let dailyDone = false;
  try {
    dailyDone = (JSON.parse(user.settings || "{}").lastDailyAt ?? null) === todayKey();
  } catch {
    dailyDone = false;
  }

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl px-5 py-6">
        <DailyCard done={dailyDone} />
        <h2 className="mb-3 mt-6 text-sm font-bold uppercase tracking-widest text-ink/50">
          Il percorso
        </h2>
        <MapView levels={mapLevels} />
      </main>
    </>
  );
}

function DailyCard({ done }: { done: boolean }) {
  if (done) {
    return (
      <Card className="flex items-center gap-3 border-verde/30 bg-verde/5">
        <CalendarCheck className="h-6 w-6 text-verde" />
        <div>
          <p className="font-bold">Daily challenge complete 🎉</p>
          <p className="text-sm text-ink/60">Your streak is safe. Come back tomorrow!</p>
        </div>
      </Card>
    );
  }
  return (
    <Link href="/play/daily">
      <Card className="flex items-center gap-3 border-amber-300/50 bg-amber-50 transition hover:-translate-y-0.5 hover:shadow-md">
        <Sparkles className="h-6 w-6 text-amber-500" />
        <div className="flex-1">
          <p className="font-bold">Daily challenge</p>
          <p className="text-sm text-ink/60">A fresh mixed set — bonus XP and keeps your streak.</p>
        </div>
        <span className="rounded-lg bg-amber-500 px-3 py-1.5 text-sm font-semibold text-white">
          Play
        </span>
      </Card>
    </Link>
  );
}
