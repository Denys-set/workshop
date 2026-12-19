"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { changePassword, resetProgress, updateSettings } from "@/app/settings/actions";
import { Button, Card, Input, Label } from "@/components/ui";
import type { GameSettings } from "@/lib/validation";

function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2">
      <span>
        <span className="font-medium">{label}</span>
        {hint && <span className="block text-xs text-ink/50">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-verde" : "bg-ink/20"}`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
            checked ? "left-[22px]" : "left-0.5"
          }`}
        />
      </button>
    </label>
  );
}

export function SettingsForm({ initial }: { initial: GameSettings }) {
  const router = useRouter();
  const [s, setS] = useState<GameSettings>(initial);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  const save = (next: GameSettings) => {
    setS(next);
    setSaved(false);
    start(async () => {
      await updateSettings(next);
      setSaved(true);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="mb-2 font-bold">Gameplay</h2>
        <Toggle label="Sound & pronunciation" hint="Speak each form aloud (Italian TTS)" checked={s.sound} onChange={(v) => save({ ...s, sound: v })} />
        <Toggle label="Strict accents" hint="Require à/è/ò… to be exactly right" checked={s.accentStrict} onChange={(v) => save({ ...s, accentStrict: v })} />
        <Toggle label="Reduced motion" hint="Minimise animations" checked={s.reducedMotion} onChange={(v) => save({ ...s, reducedMotion: v })} />

        <div className="mt-3">
          <Label>Questions per run</Label>
          <div className="flex gap-2">
            {([8, 10, 15] as const).map((n) => (
              <Button
                key={n}
                variant={s.questionsPerRun === n ? "primary" : "outline"}
                onClick={() => save({ ...s, questionsPerRun: n })}
              >
                {n}
              </Button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <Label>Speech speed: {s.ttsRate.toFixed(2)}×</Label>
          <input
            type="range"
            min={0.5}
            max={1.5}
            step={0.05}
            value={s.ttsRate}
            onChange={(e) => save({ ...s, ttsRate: Number(e.target.value) })}
            className="w-full accent-verde"
          />
        </div>

        {saved && !pending && <p className="mt-3 text-sm text-verde">Saved ✓</p>}
      </Card>

      <ChangePasswordCard />
      <DangerZone />
    </div>
  );
}

function ChangePasswordCard() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  return (
    <Card>
      <h2 className="mb-2 font-bold">Change password</h2>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setMsg(null);
          start(async () => {
            const res = await changePassword({ currentPassword: current, newPassword: next });
            if ("error" in res) setMsg({ ok: false, text: res.error });
            else {
              setMsg({ ok: true, text: "Password updated ✓" });
              setCurrent("");
              setNext("");
            }
          });
        }}
      >
        <div>
          <Label>Current password</Label>
          <Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
        </div>
        <div>
          <Label>New password</Label>
          <Input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        </div>
        {msg && <p className={`text-sm ${msg.ok ? "text-verde" : "text-rosso"}`}>{msg.text}</p>}
        <Button type="submit" disabled={pending || !current || !next}>
          Update password
        </Button>
      </form>
    </Card>
  );
}

function DangerZone() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();

  return (
    <Card className="border-rosso/30">
      <h2 className="mb-2 font-bold text-rosso">Danger zone</h2>
      <p className="mb-3 text-sm text-ink/60">
        Reset all XP, stars and learning progress. Your account stays.
      </p>
      {confirming ? (
        <div className="flex gap-2">
          <Button
            variant="danger"
            disabled={pending}
            onClick={() =>
              start(async () => {
                await resetProgress();
                router.push("/map");
                router.refresh();
              })
            }
          >
            Yes, reset everything
          </Button>
          <Button variant="outline" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        <Button variant="outline" onClick={() => setConfirming(true)}>
          Reset progress
        </Button>
      )}
    </Card>
  );
}
