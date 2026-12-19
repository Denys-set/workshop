import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getCoachContent } from "@/lib/game/coach";
import type { CoachDb } from "@/lib/game/coach-repo";

/**
 * GET /api/coach/{tense} (T6) — wires T4's `getCoachContent` into the repo's route-handler
 * convention (`src/app/api/progress/route.ts`): auth gate first, then map the discriminated
 * result to the contract's HTTP status + unified error envelope (contracts/openapi.yaml
 * `components.schemas.Error`, operationId `getCoachContent`).
 *
 * `db` is an injectable optional third parameter so T8's no-leak contract test can exercise this
 * handler against a real seeded in-memory db instead of a mocked `getCoachContent`. It's only
 * forwarded to `getCoachContent` when explicitly supplied — left `undefined` in production and in
 * every other test, this calls `getCoachContent` with exactly the same two arguments as before,
 * so `getCoachContent`'s own default (the app's real connection) still applies unchanged.
 */
export async function GET(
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

  const { tense } = await params;
  const content = db ? getCoachContent(tense, user, db) : getCoachContent(tense, user);

  if (content.kind === "locked") {
    return NextResponse.json(
      {
        code: "coach.tense_locked",
        message: "This tense isn't unlocked yet.",
        details: { unlocksAtLevelId: content.unlocksAtLevelId },
      },
      { status: 403 }
    );
  }

  if (content.kind === "not_found") {
    return NextResponse.json(
      { code: "coach.tense_not_found", message: "This tense doesn't exist." },
      { status: 404 }
    );
  }

  const { tense: contentTense, grammar, practiceAvailable, nextExercise } = content;
  return NextResponse.json({ tense: contentTense, grammar, practiceAvailable, nextExercise });
}
