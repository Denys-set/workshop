"use client";

/** Speak an Italian string via the browser's Web Speech API (free, no network). */
export function speak(
  text: string,
  opts: { rate?: number; enabled?: boolean } = {}
): void {
  const { rate = 1, enabled = true } = opts;
  if (!enabled || typeof window === "undefined" || !window.speechSynthesis) return;

  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = "it-IT";
  utter.rate = rate;
  const voices = window.speechSynthesis.getVoices();
  const italian = voices.find((v) => v.lang?.toLowerCase().startsWith("it"));
  if (italian) utter.voice = italian;

  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utter);
}
