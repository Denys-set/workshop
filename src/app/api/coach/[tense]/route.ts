import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getCoachContent } from "@/lib/game/coach";

/**
 * GET /api/coach/{tense} (T6) — wires T4's `getCoachContent` into the repo's route-handler
 * convention (`src/app/api/progress/route.ts`): auth gate first, then map the discriminated
 * result to the contract's HTTP status + unified error envelope (contracts/openapi.yaml
 * `components.schemas.Error`, operationId `getCoachContent`).
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ tense: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "coach.unauthorized", message: "Log in to use the grammar coach." },
      { status: 401 }
    );
  }

  const { tense } = await params;
  const content = getCoachContent(tense, user);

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
