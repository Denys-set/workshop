import { PlayClient } from "@/components/game/play-client";
import { requireUser } from "@/lib/auth/current-user";
import { parseSettings } from "@/lib/validation";

export default async function PlayPage({ params }: { params: { levelId: string } }) {
  const user = await requireUser();
  const s = parseSettings(user.settings);
  const id = Number(params.levelId);
  return (
    <PlayClient
      sessionUrl={`/api/levels/${id}/session`}
      completeUrl={`/api/levels/${id}/complete`}
      settings={{ accentStrict: s.accentStrict, sound: s.sound, ttsRate: s.ttsRate, reducedMotion: s.reducedMotion }}
    />
  );
}
