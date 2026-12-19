"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Heart } from "lucide-react";
import { Progress } from "@/components/ui";
import { usePlayStore } from "@/lib/game/store";

export function Hud() {
  const { run, index, questions } = usePlayStore();
  const total = questions.length;
  const maxHearts = Math.max(run.hearts, 5);

  return (
    <div className="mb-6 space-y-3" aria-live="polite">
      <div className="flex items-center justify-between">
        <div className="flex gap-1" aria-label={`${run.hearts} hearts left`}>
          {Array.from({ length: maxHearts }).map((_, i) => (
            <Heart
              key={i}
              className={
                i < run.hearts ? "h-5 w-5 fill-rosso text-rosso" : "h-5 w-5 text-ink/15"
              }
            />
          ))}
        </div>
        <div className="flex items-center gap-4 text-sm font-semibold">
          <AnimatePresence mode="popLayout">
            {run.combo >= 2 && (
              <motion.span
                key={run.combo}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ opacity: 0 }}
                className="rounded-full bg-rosso/10 px-2.5 py-0.5 text-rosso"
              >
                🔥 {run.combo}× combo
              </motion.span>
            )}
          </AnimatePresence>
          <span className="tabular-nums text-ink/70">{run.score} pts</span>
        </div>
      </div>
      <Progress value={total ? (index / total) * 100 : 0} />
      <p className="text-right text-xs text-ink/50">
        {Math.min(index + 1, total)} / {total}
      </p>
    </div>
  );
}
