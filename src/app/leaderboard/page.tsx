import { desc } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui";
import { requireUser } from "@/lib/auth/current-user";
import { levelFromXp } from "@/lib/game/progression";

export default async function LeaderboardPage() {
  const me = await requireUser();

  const topXp = db
    .select({ username: users.username, xp: users.xp })
    .from(users)
    .orderBy(desc(users.xp))
    .limit(20)
    .all();

  const topStreak = db
    .select({ username: users.username, streak: users.streakCount })
    .from(users)
    .orderBy(desc(users.streakCount))
    .limit(10)
    .all();

  return (
    <>
      <AppHeader user={me} />
      <main className="mx-auto grid max-w-3xl gap-6 px-5 py-6 sm:grid-cols-5">
        <section className="sm:col-span-3">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-ink/50">
            Top by XP
          </h2>
          <Card className="p-0">
            <ul>
              {topXp.map((row, i) => (
                <li
                  key={row.username}
                  className={`flex items-center gap-3 border-b border-ink/5 px-4 py-2.5 last:border-0 ${
                    row.username === me.username ? "bg-verde/5 font-semibold" : ""
                  }`}
                >
                  <span className="w-6 text-right tabular-nums text-ink/40">{i + 1}</span>
                  <span className="flex-1 truncate">{row.username}</span>
                  <span className="text-xs text-ink/50">Lv {levelFromXp(row.xp)}</span>
                  <span className="tabular-nums">{row.xp} XP</span>
                </li>
              ))}
            </ul>
          </Card>
        </section>

        <section className="sm:col-span-2">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-ink/50">
            Longest streaks
          </h2>
          <Card className="p-0">
            <ul>
              {topStreak.map((row, i) => (
                <li
                  key={row.username}
                  className={`flex items-center gap-3 border-b border-ink/5 px-4 py-2.5 last:border-0 ${
                    row.username === me.username ? "bg-verde/5 font-semibold" : ""
                  }`}
                >
                  <span className="w-6 text-right tabular-nums text-ink/40">{i + 1}</span>
                  <span className="flex-1 truncate">{row.username}</span>
                  <span>🔥 {row.streak}</span>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      </main>
    </>
  );
}
