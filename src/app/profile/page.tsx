import { eq } from "drizzle-orm";
import { formatDistanceToNow } from "date-fns";
import { db } from "@/db";
import { achievements as achievementsTable, userProgress } from "@/db/schema";
import { AppHeader } from "@/components/app-header";
import { AchievementsGrid } from "@/components/achievements-grid";
import { Card, Progress } from "@/components/ui";
import { TENSE_LABELS, type Tense } from "@/lib/conjugation";
import { requireUser } from "@/lib/auth/current-user";
import { computeStats } from "@/lib/game/achievements";

export default async function ProfilePage() {
  const user = await requireUser();
  const stats = computeStats(user.id);
  const progress = db.select().from(userProgress).where(eq(userProgress.userId, user.id)).all();
  const earned = new Set(
    db.select({ key: achievementsTable.key }).from(achievementsTable).where(eq(achievementsTable.userId, user.id)).all().map((a) => a.key)
  );

  const verbsSeen = new Set(progress.map((p) => p.verbId)).size;
  const mastered = progress.filter((p) => p.mastery >= 5).length;
  const totalCorrect = progress.reduce((s, p) => s + p.correctCount, 0);
  const totalWrong = progress.reduce((s, p) => s + p.wrongCount, 0);
  const accuracy = totalCorrect + totalWrong ? Math.round((totalCorrect / (totalCorrect + totalWrong)) * 100) : 0;

  // Mastery by tense (% of seen items at mastery ≥ 4).
  const byTense = new Map<string, { total: number; strong: number }>();
  for (const p of progress) {
    const b = byTense.get(p.tense) ?? { total: 0, strong: 0 };
    b.total += 1;
    if (p.mastery >= 4) b.strong += 1;
    byTense.set(p.tense, b);
  }

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl space-y-6 px-5 py-6">
        <Card className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-verde text-2xl font-black text-white">
            {user.username.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-black">{user.username}</h1>
            <p className="text-sm text-ink/60">
              Level {user.level} · {user.xp} XP · 🔥 {user.streakCount}
              {user.createdAt && ` · joined ${formatDistanceToNow(new Date(user.createdAt))} ago`}
            </p>
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard value={totalCorrect} label="Correct answers" />
          <StatCard value={`${accuracy}%`} label="Accuracy" />
          <StatCard value={verbsSeen} label="Verbs practiced" />
          <StatCard value={mastered} label="Forms mastered" />
          <StatCard value={`${stats.bestCombo}×`} label="Best combo" />
          <StatCard value={stats.threeStarLevels} label="3-star levels" />
          <StatCard value={stats.perfectLevels} label="Perfect runs" />
          <StatCard value={stats.masteredIrregulars} label="Irregulars mastered" />
        </div>

        {byTense.size > 0 && (
          <section>
            <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-ink/50">
              Mastery by tense
            </h2>
            <Card className="space-y-3">
              {[...byTense.entries()].map(([tense, b]) => {
                const pct = Math.round((b.strong / b.total) * 100);
                return (
                  <div key={tense}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span>{TENSE_LABELS[tense as Tense] ?? tense}</span>
                      <span className="text-ink/50">{pct}%</span>
                    </div>
                    <Progress value={pct} />
                  </div>
                );
              })}
            </Card>
          </section>
        )}

        <section>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-ink/50">
            Achievements
          </h2>
          <AchievementsGrid earned={earned} />
        </section>
      </main>
    </>
  );
}

function StatCard({ value, label }: { value: number | string; label: string }) {
  return (
    <Card className="text-center">
      <p className="text-2xl font-black">{value}</p>
      <p className="text-xs text-ink/50">{label}</p>
    </Card>
  );
}
