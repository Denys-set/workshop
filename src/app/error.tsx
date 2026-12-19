"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface the error in the console for debugging.
    console.error(error);
  }, [error]);

  const isChunkError = /chunk|Loading chunk|dynamically imported module/i.test(error.message);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-black">Qualcosa è andato storto</h1>
      <p className="max-w-sm text-ink/60">
        {isChunkError
          ? "The app was updated — a hard reload will fix this."
          : "An unexpected error occurred. You can try again."}
      </p>
      <div className="flex gap-3">
        <button
          onClick={() => reset()}
          className="rounded-xl border border-ink/15 bg-white px-5 py-2.5 font-semibold transition hover:bg-ink/5"
        >
          Try again
        </button>
        <button
          onClick={() => window.location.reload()}
          className="rounded-xl bg-verde px-5 py-2.5 font-semibold text-white transition hover:brightness-110"
        >
          Reload
        </button>
      </div>
    </main>
  );
}
