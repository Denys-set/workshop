"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { Lock, Play, Star } from "lucide-react";

export interface MapLevel {
  id: number;
  order: number;
  title: string;
  description: string;
  requiredXp: number;
  unlocked: boolean;
  stars: number;
  isNext: boolean;
}

export function MapView({ levels }: { levels: MapLevel[] }) {
  return (
    <ol className="relative mx-auto max-w-md space-y-4 py-2">
      {levels.map((lvl, i) => {
        const side = i % 2 === 0 ? "justify-start" : "justify-end";
        return (
          <li key={lvl.id} className={`flex ${side}`}>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="w-[82%]"
            >
              <LevelNode level={lvl} />
            </motion.div>
          </li>
        );
      })}
    </ol>
  );
}

function LevelNode({ level }: { level: MapLevel }) {
  const body = (
    <div
      className={`relative rounded-2xl border p-4 shadow-sm transition ${
        level.unlocked
          ? "border-ink/10 bg-white hover:-translate-y-0.5 hover:shadow-md"
          : "border-ink/5 bg-ink/5 opacity-70"
      } ${level.isNext ? "ring-2 ring-verde" : ""}`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-black text-white ${
            level.unlocked ? "bg-verde" : "bg-ink/30"
          }`}
        >
          {level.unlocked ? level.order : <Lock className="h-4 w-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{level.title}</p>
          <p className="truncate text-xs text-ink/50">{level.description}</p>
        </div>
        {level.unlocked && <Play className="h-5 w-5 shrink-0 text-verde" />}
      </div>

      <div className="mt-2 flex items-center gap-1">
        {[1, 2, 3].map((n) => (
          <Star
            key={n}
            className={`h-4 w-4 ${n <= level.stars ? "fill-amber-400 text-amber-400" : "text-ink/15"}`}
          />
        ))}
        {!level.unlocked && (
          <span className="ml-auto text-xs text-ink/40">needs {level.requiredXp} XP</span>
        )}
      </div>
    </div>
  );

  if (!level.unlocked) return body;
  return (
    <Link href={`/play/${level.id}`} aria-label={`Play ${level.title}`}>
      {body}
    </Link>
  );
}
