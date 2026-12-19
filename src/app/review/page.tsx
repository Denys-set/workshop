import { PlayClient } from "@/components/game/play-client";
import { requireUser } from "@/lib/auth/current-user";
import { parseSettings } from "@/lib/validation";

export default async function ReviewPage() {
  const user = await requireUser();
  const s = parseSettings(user.settings);
  return (
    <PlayClient
      sessionUrl="/api/review/session"
      completeUrl="/api/progress"
      settings={{ accentStrict: s.accentStrict, sound: s.sound, ttsRate: s.ttsRate, reducedMotion: s.reducedMotion }}
      emptyMessage="No mistakes to review — nice work! Play a level to practice more."
    />
  );
}
