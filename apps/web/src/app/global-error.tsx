"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const reference = error.digest ?? "local-dev";
  return (
    <html lang="en">
      <body style={{ background: "#0B0D10", color: "#E8EAED", fontFamily: "system-ui, sans-serif", margin: 0 }}>
        <main style={{ maxWidth: 512, margin: "0 auto", padding: "4rem 1.5rem" }}>
          <p style={{ opacity: 0.7 }}>500</p>
          <h1 style={{ fontSize: "1.75rem" }}>Something went wrong</h1>
          <p style={{ opacity: 0.8, lineHeight: 1.5 }}>
            The website failed to render. Expert Advisors on your MT5 terminal keep trading and protecting
            positions on their own.
          </p>
          <p style={{ fontSize: 12, opacity: 0.7 }}>Error reference: {reference}</p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              marginTop: 24,
              minHeight: 44,
              padding: "0 16px",
              borderRadius: 6,
              border: 0,
              background: "#D4A537",
              color: "#0B0D10",
              fontWeight: 600,
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
