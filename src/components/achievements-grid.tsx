import { Lock, Trophy } from "lucide-react";
import { ACHIEVEMENTS } from "@/lib/game/achievements";

export function AchievementsGrid({ earned }: { earned: Set<string> }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {ACHIEVEMENTS.map((a) => {
        const has = earned.has(a.key);
        return (
          <div
            key={a.key}
            className={`rounded-xl border p-3 text-center ${
              has ? "border-amber-300/60 bg-amber-50" : "border-ink/10 bg-ink/5 opacity-70"
            }`}
          >
            {has ? (
              <Trophy className="mx-auto h-6 w-6 text-amber-500" />
            ) : (
              <Lock className="mx-auto h-6 w-6 text-ink/30" />
            )}
            <p className="mt-1.5 text-sm font-bold">{a.title}</p>
            <p className="text-xs text-ink/50">{a.description}</p>
          </div>
        );
      })}
    </div>
  );
}
