"use client";

import Link from "next/link";
import { Star, Trophy } from "lucide-react";
import { Button, Card } from "@/components/ui";

export interface ServerResult {
  result: { score: number; accuracy: number; maxCombo: number; stars: number; survived: boolean; xpEarned: number };
  applied?: { xpEarned: number; totalXp: number; playerLevel: number; streak: number; bestStars: number };
  unlocked: { key: string; title: string; description: string }[];
}

export function Results({
  data,
  won,
  onRetry,
}: {
  data: ServerResult;
  won: boolean;
  onRetry: () => void;
}) {
  const { result, applied, unlocked } = data;
  return (
    <Card className="text-center">
      <Trophy className={`mx-auto h-12 w-12 ${won ? "text-verde" : "text-ink/30"}`} />
      <h2 className="mt-2 text-2xl font-black">
        {won ? "Livello completato!" : "Senza vite…"}
      </h2>

      <div className="mt-4 flex justify-center gap-1">
        {[1, 2, 3].map((n) => (
          <Star
            key={n}
            className={`h-9 w-9 ${
              n <= result.stars ? "fill-amber-400 text-amber-400" : "text-ink/15"
            }`}
          />
        ))}
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3 text-sm">
        <Stat label="Accuracy" value={`${Math.round(result.accuracy * 100)}%`} />
        <Stat label="Best combo" value={`${result.maxCombo}×`} />
        <Stat label="XP earned" value={`+${applied?.xpEarned ?? result.xpEarned}`} />
      </div>
      {applied && (
        <p className="mt-3 text-sm text-ink/60">
          Total XP {applied.totalXp} · Level {applied.playerLevel} · 🔥 {applied.streak}
        </p>
      )}

      {unlocked.length > 0 && (
        <div className="mt-4 space-y-2">
          {unlocked.map((a) => (
            <div key={a.key} className="rounded-lg bg-amber-100/70 px-3 py-2 text-sm text-amber-800">
              🏆 <strong>{a.title}</strong> — {a.description}
            </div>
          ))}
        </div>
      )}

      <div className="mt-6 flex gap-2">
        <Button variant="outline" className="flex-1" onClick={onRetry}>
          Play again
        </Button>
        <Link href="/map" className="flex-1">
          <Button className="w-full">Back to map</Button>
        </Link>
      </div>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-ink/5 py-3">
      <p className="text-lg font-black">{value}</p>
      <p className="text-xs text-ink/50">{label}</p>
    </div>
  );
}
