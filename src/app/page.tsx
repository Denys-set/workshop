import Link from "next/link";

export default function LandingPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-6 text-center">
      <div className="space-y-3">
        <p className="text-sm font-semibold uppercase tracking-widest text-verde">
          Impara i verbi italiani
        </p>
        <h1 className="text-5xl font-black tracking-tight sm:text-6xl">
          Verbi<span className="text-rosso">.</span>
        </h1>
        <p className="mx-auto max-w-md text-lg text-ink/70">
          A browser game to master Italian verb conjugation — level by level,
          with spaced repetition that remembers exactly what you keep getting
          wrong.
        </p>
      </div>
      <div className="flex gap-3">
        <Link
          href="/register"
          className="rounded-xl bg-verde px-6 py-3 font-semibold text-white shadow-sm transition hover:brightness-110"
        >
          Start playing
        </Link>
        <Link
          href="/login"
          className="rounded-xl border border-ink/15 bg-white px-6 py-3 font-semibold transition hover:bg-ink/5"
        >
          Continue
        </Link>
      </div>
    </main>
  );
}
