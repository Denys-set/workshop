import Link from "next/link";
import { Flame, Heart } from "lucide-react";
import { logout } from "@/app/(auth)/actions";
import { Button, Progress } from "@/components/ui";
import type { User } from "@/db/schema";
import { levelFromXp, xpForLevel, xpProgressPct } from "@/lib/game/progression";

const NAV = [
  { href: "/map", label: "Map" },
  { href: "/coach", label: "Coach" },
  { href: "/review", label: "Review" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/profile", label: "Profile" },
  { href: "/settings", label: "Settings" },
];

export function AppHeader({ user }: { user: User }) {
  const lvl = levelFromXp(user.xp);
  const toNext = xpForLevel(lvl + 1) - user.xp;

  return (
    <header className="sticky top-0 z-10 border-b border-ink/10 bg-bianco/80 backdrop-blur">
      <div className="mx-auto max-w-3xl px-5 py-3">
        <div className="flex items-center justify-between gap-3">
          <Link href="/map" className="text-xl font-black">
            Verbi<span className="text-rosso">.</span>
          </Link>
          <div className="flex items-center gap-3 text-sm font-semibold">
            <span className="flex items-center gap-1" title="Hearts">
              <Heart className="h-4 w-4 fill-rosso text-rosso" /> {user.hearts}
            </span>
            <span className="flex items-center gap-1" title="Daily streak">
              <Flame className="h-4 w-4 text-amber-500" /> {user.streakCount}
            </span>
            <form action={logout}>
              <Button variant="ghost" className="px-2 py-1 text-ink/50">
                Log out
              </Button>
            </form>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-3">
          <span className="rounded-full bg-verde px-2 py-0.5 text-xs font-bold text-white">
            Lv {lvl}
          </span>
          <Progress value={xpProgressPct(user.xp)} className="flex-1" />
          <span className="whitespace-nowrap text-xs text-ink/50">{toNext} XP to go</span>
        </div>

        <nav className="mt-2 flex gap-4 text-sm text-ink/60">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="hover:text-ink">
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
