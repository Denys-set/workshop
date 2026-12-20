import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/current-user";
import { gradeCoachAnswer } from "@/lib/game/coach";
import type { CoachDb } from "@/lib/game/coach-repo";

const CoachAnswerSubmit = z.object({
  exerciseId: z.number(),
  answer: z.string().min(1),
});

/**
 * Grade a single coach exercise answer (T5's `gradeCoachAnswer`) — AC-02..AC-06.
 *
 * `db` is an injectable optional third parameter so T8's no-leak contract test can exercise this
 * handler against a real seeded in-memory db instead of a mocked `gradeCoachAnswer`. It's only
 * forwarded to `gradeCoachAnswer` when explicitly supplied — left `undefined` in production and in
 * every other test, this calls `gradeCoachAnswer` with exactly the same four arguments as before,
 * so `gradeCoachAnswer`'s own default (the app's real connection) still applies unchanged.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ tense: string }> },
  db?: CoachDb
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "coach.unauthorized", message: "Log in to use the grammar coach." },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = CoachAnswerSubmit.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "coach.invalid_request", message: "answer must be a non-empty string" },
      { status: 400 }
    );
  }

  const { tense } = await params;
  const result = db
    ? gradeCoachAnswer(tense, parsed.data.exerciseId, parsed.data.answer, user, db)
    : gradeCoachAnswer(tense, parsed.data.exerciseId, parsed.data.answer, user);

  if (result.kind === "locked") {
    return NextResponse.json(
      {
        code: "coach.tense_locked",
        message: "This tense isn't unlocked yet.",
        details: { unlocksAtLevelId: result.unlocksAtLevelId },
      },
      { status: 403 }
    );
  }

  if (result.kind === "not_found") {
    return NextResponse.json(
      { code: "coach.exercise_not_found", message: "Unknown exercise for this tense." },
      { status: 404 }
    );
  }

  const { correct, category, revealedAnswer, nextExercise } = result;
  return NextResponse.json({ correct, category, revealedAnswer, nextExercise });
}
