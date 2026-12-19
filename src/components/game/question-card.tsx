"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Button, Card, Input } from "@/components/ui";
import { TENSE_LABELS } from "@/lib/conjugation";
import type { Question } from "@/lib/game/question";
import { usePlayStore } from "@/lib/game/store";
import { cn } from "@/lib/utils";
import { SpeakButton } from "./speak-button";

const COLS = 2; // options render in a 2-column grid

export function QuestionCard({ question }: { question: Question }) {
  const submit = usePlayStore((s) => s.submit);
  const settings = usePlayStore((s) => s.settings);
  const [value, setValue] = useState("");
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset + autofocus whenever the question changes (keeps fast entry snappy).
  useEffect(() => {
    setValue("");
    setSelected(0);
    inputRef.current?.focus();
  }, [question.verbId, question.person, question.tense]);

  // Multiple choice: move the highlight with arrow keys, confirm with Enter.
  useEffect(() => {
    if (question.kind !== "multiple_choice" || !question.options) return;
    const opts = question.options;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submit(opts[selected]);
        return;
      }
      const col = selected % COLS;
      let next = selected;
      if (e.key === "ArrowRight" && col < COLS - 1 && selected + 1 < opts.length) next = selected + 1;
      else if (e.key === "ArrowLeft" && col > 0) next = selected - 1;
      else if (e.key === "ArrowDown" && selected + COLS < opts.length) next = selected + COLS;
      else if (e.key === "ArrowUp" && selected - COLS >= 0) next = selected - COLS;
      else return;
      e.preventDefault();
      setSelected(next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [question, submit, selected]);

  const label = TENSE_LABELS[question.tense] ?? question.tense;

  return (
    <motion.div
      key={`${question.verbId}-${question.tense}-${question.person}`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <Card className="text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-verde">{label}</p>

        <div className="mt-4 flex items-center justify-center gap-2">
          <h2 className="text-3xl font-black">
            {question.kind === "fill_blank" ? (
              question.prompt
            ) : (
              <>
                <span className="text-ink/50">{question.pronoun}</span>{" "}
                <span>{question.infinitive}</span>
              </>
            )}
          </h2>
          <SpeakButton text={question.infinitive} rate={settings.ttsRate} enabled={settings.sound} />
        </div>
        <p className="mt-1 text-sm italic text-ink/50">
          {question.english}
          {question.russian ? <span className="not-italic"> · {question.russian}</span> : null}
        </p>

        {question.kind === "multiple_choice" && question.options ? (
          <>
          <div className="mt-6 grid grid-cols-2 gap-2">
            {question.options.map((opt, i) => (
              <Button
                key={opt}
                variant="outline"
                className={cn(
                  "py-3 text-base",
                  i === selected && "border-verde ring-2 ring-verde"
                )}
                onClick={() => submit(opt)}
                onMouseEnter={() => setSelected(i)}
              >
                {opt}
              </Button>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink/40">Use ← ↑ ↓ → to choose, Enter to confirm</p>
          </>
        ) : (
          <form
            className="mt-6 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (value.trim()) submit(value.trim());
            }}
          >
            <Input
              ref={inputRef}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Type the conjugated form…"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-label="Your answer"
            />
            <Button type="submit" disabled={!value.trim()}>
              Check
            </Button>
          </form>
        )}
      </Card>
    </motion.div>
  );
}
