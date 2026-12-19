"use client";

import { motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button, Card } from "@/components/ui";
import { usePlayStore } from "@/lib/game/store";
import { SpeakButton } from "./speak-button";

export function Feedback() {
  const feedback = usePlayStore((s) => s.feedback);
  const next = usePlayStore((s) => s.next);
  const status = usePlayStore((s) => s.status);
  const settings = usePlayStore((s) => s.settings);
  const continueRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    continueRef.current?.focus();
  }, [feedback]);

  if (!feedback) return null;
  const { correct, expected, accentPerfect } = feedback;
  const isLastLost = status === "lost";

  return (
    <motion.div
      initial={{ opacity: 0, scale: correct ? 0.98 : 1 }}
      animate={{ opacity: 1, scale: 1, x: correct ? 0 : [0, -8, 8, -6, 6, 0] }}
      transition={{ duration: correct ? 0.2 : 0.4 }}
    >
      <Card className={correct ? "border-verde/40 bg-verde/5" : "border-rosso/40 bg-rosso/5"}>
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-full text-white ${
              correct ? "bg-verde" : "bg-rosso"
            }`}
          >
            {correct ? <Check className="h-6 w-6" /> : <X className="h-6 w-6" />}
          </span>
          <div className="flex-1">
            <p className="font-bold">{correct ? "Bravo!" : "Non proprio…"}</p>
            <p className="flex items-center gap-1 text-sm text-ink/70">
              Correct form: <strong className="text-ink">{expected}</strong>
              <SpeakButton text={expected} rate={settings.ttsRate} enabled={settings.sound} className="h-7 w-7" />
            </p>
          </div>
        </div>

        {correct && !accentPerfect && (
          <p className="mt-3 rounded-lg bg-amber-100/70 px-3 py-2 text-sm text-amber-800">
            Accepted — but watch the accents: <strong>{expected}</strong>
          </p>
        )}

        {!isLastLost && (
          <Button ref={continueRef} className="mt-4 w-full" onClick={next}>
            Continue
          </Button>
        )}
      </Card>
    </motion.div>
  );
}
