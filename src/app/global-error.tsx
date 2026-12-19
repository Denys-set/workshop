"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 16, textAlign: "center", padding: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 800 }}>Something went wrong</h1>
        <p style={{ color: "#555", maxWidth: 360 }}>
          The app hit an unexpected error. Reloading usually fixes it.
        </p>
        <div style={{ display: "flex", gap: 12 }}>
          <button onClick={() => reset()} style={{ padding: "10px 20px", borderRadius: 12, border: "1px solid #ddd", background: "#fff", fontWeight: 600 }}>
            Try again
          </button>
          <button onClick={() => window.location.reload()} style={{ padding: "10px 20px", borderRadius: 12, background: "#1a8754", color: "#fff", fontWeight: 600, border: "none" }}>
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
