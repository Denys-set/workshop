import { PlayClient } from "@/components/game/play-client";
import { requireUser } from "@/lib/auth/current-user";
import { parseSettings } from "@/lib/validation";

export default async function DailyPage() {
  const user = await requireUser();
  const s = parseSettings(user.settings);
  return (
    <PlayClient
      sessionUrl="/api/daily/session"
      completeUrl="/api/daily/complete"
      settings={{ accentStrict: s.accentStrict, sound: s.sound, ttsRate: s.ttsRate, reducedMotion: s.reducedMotion }}
    />
  );
}
