"use client";

import { Volume2 } from "lucide-react";
import { speak } from "@/lib/game/tts";
import { cn } from "@/lib/utils";

export function SpeakButton({
  text,
  rate = 1,
  enabled = true,
  className,
}: {
  text: string;
  rate?: number;
  enabled?: boolean;
  className?: string;
}) {
  if (!enabled) return null;
  return (
    <button
      type="button"
      aria-label={`Listen to ${text}`}
      onClick={() => speak(text, { rate, enabled })}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-full text-verde transition hover:bg-verde/10",
        className
      )}
    >
      <Volume2 className="h-5 w-5" />
    </button>
  );
}
