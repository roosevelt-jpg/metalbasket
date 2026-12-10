"use client";

import Link from "next/link";
import { useEffect } from "react";
import { captureException } from "@/lib/sentry";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void captureException(error, { digest: error.digest, boundary: "app-error" });
  }, [error]);

  const reference = error.digest ?? "local-dev";

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center px-6 py-16">
      <p className="text-sm text-[var(--text-muted)]">500</p>
      <h1 className="mt-2 text-3xl font-semibold">Something went wrong</h1>
      <p className="mt-3 text-[var(--text-muted)]">
        The website hit an error. Expert Advisors on your MT5 terminal keep managing and protecting open
        positions on their own.
      </p>
      <p className="mt-4 text-xs text-[var(--text-muted)]">
        Error reference: <span className="tabular text-[var(--text)]">{reference}</span>
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          className="rounded-md bg-[var(--primary)] px-4 py-3 text-[var(--on-primary)]"
          onClick={() => reset()}
        >
          Try again
        </button>
        <Link className="rounded-md border border-[var(--border)] px-4 py-3 text-[var(--text)] no-underline" href="/support">
          Contact support
        </Link>
      </div>
    </main>
  );
}
