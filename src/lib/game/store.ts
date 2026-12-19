"use client";

import { create } from "zustand";
import type { Mood, Person, Tense } from "@/lib/conjugation";
import { gradeAnswer, type Grade } from "./answer";
import type { Question } from "./question";
import { applyAnswer, initRun, type RunState } from "./scoring";

export interface AnswerLog {
  verbId: number;
  mood: Mood;
  tense: Tense;
  person: Person;
  input: string;
  ms: number;
  correct: boolean;
}

export interface PlaySettings {
  accentStrict: boolean;
  sound: boolean;
  ttsRate: number;
  reducedMotion: boolean;
}

type Status = "idle" | "playing" | "won" | "lost";

interface PlayState {
  levelId: number | null;
  questions: Question[];
  index: number;
  status: Status;
  run: RunState;
  feedback: (Grade & { input: string }) | null;
  questionStartedAt: number;
  answers: AnswerLog[];
  settings: PlaySettings;

  init: (p: { levelId: number; questions: Question[]; hearts: number; settings: PlaySettings }) => void;
  submit: (input: string) => void;
  next: () => void;
  reset: () => void;
}

const DEFAULTS: PlaySettings = { accentStrict: false, sound: true, ttsRate: 1, reducedMotion: false };

export const usePlayStore = create<PlayState>((set, get) => ({
  levelId: null,
  questions: [],
  index: 0,
  status: "idle",
  run: initRun(),
  feedback: null,
  questionStartedAt: 0,
  answers: [],
  settings: DEFAULTS,

  init: ({ levelId, questions, hearts, settings }) =>
    set({
      levelId,
      questions,
      index: 0,
      status: questions.length ? "playing" : "won",
      run: initRun(hearts),
      feedback: null,
      questionStartedAt: Date.now(),
      answers: [],
      settings,
    }),

  submit: (input) => {
    const { status, questions, index, run, settings, answers, questionStartedAt } = get();
    if (status !== "playing" || get().feedback) return; // ignore double-submit
    const q = questions[index];
    const ms = Date.now() - questionStartedAt;
    const grade = gradeAnswer(q.expected, input, { strict: settings.accentStrict });
    const nextRun = applyAnswer(run, grade.correct, ms);
    const log: AnswerLog = {
      verbId: q.verbId, mood: q.mood, tense: q.tense, person: q.person, input, ms, correct: grade.correct,
    };
    set({
      run: nextRun,
      feedback: { ...grade, input },
      answers: [...answers, log],
      status: nextRun.hearts <= 0 ? "lost" : "playing",
    });
  },

  next: () => {
    const { index, questions, status } = get();
    if (status !== "playing") return;
    const ni = index + 1;
    if (ni >= questions.length) {
      set({ status: "won", feedback: null });
      return;
    }
    set({ index: ni, feedback: null, questionStartedAt: Date.now() });
  },

  reset: () =>
    set({
      levelId: null, questions: [], index: 0, status: "idle",
      run: initRun(), feedback: null, answers: [], questionStartedAt: 0,
    }),
}));
