"use client";

import { motion } from "framer-motion";
import { BookOpen } from "lucide-react";
import { Button, Card } from "@/components/ui";
import type { GrammarContent } from "@/lib/game/grammar";
import { SpeakButton } from "./speak-button";

export function GrammarIntro({
  grammar,
  sound,
  ttsRate,
  onStart,
}: {
  grammar: GrammarContent;
  sound: boolean;
  ttsRate: number;
  onStart: () => void;
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <Card>
        <div className="mb-3 flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-verde" />
          <h2 className="text-xl font-black">{grammar.title}</h2>
        </div>
        <p className="text-ink/70">{grammar.intro}</p>

        <div className="mt-4 space-y-1.5 rounded-xl bg-ink/5 p-4">
          {grammar.rules.map((r, i) => (
            <p key={i} className="font-mono text-sm text-ink/80">
              {r}
            </p>
          ))}
        </div>

        <div className="mt-4 space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-ink/40">Examples</p>
          {grammar.examples.map((ex, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="font-semibold">{ex.it}</span>
              <SpeakButton text={ex.it} rate={ttsRate} enabled={sound} className="h-7 w-7" />
              <span className="text-sm text-ink/50">— {ex.en}</span>
            </div>
          ))}
        </div>

        <Button className="mt-6 w-full" onClick={onStart} autoFocus>
          Start
        </Button>
      </Card>
    </motion.div>
  );
}
