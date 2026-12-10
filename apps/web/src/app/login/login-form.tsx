"use client";

import { Button } from "@metalbasket/ui";
import Link from "next/link";
import { useState } from "react";
import { sendMagicLink, startGoogleSignIn } from "@/server/auth-actions";

export function LoginForm({ google, initialError }: { google: boolean; initialError?: string }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState(initialError ?? "");
  const [loading, setLoading] = useState(false);

  return (
    <form
      className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-6"
      onSubmit={async (event) => {
        event.preventDefault();
        setLoading(true);
        setError("");
        const result = await sendMagicLink(email);
        if (result && !result.ok) {
          setError(result.error);
          setLoading(false);
        }
      }}
    >
      <Link href="/" className="text-sm font-semibold text-[var(--text)] no-underline">
        MetalBasket
      </Link>
      <h1 className="mt-4 text-xl font-semibold">Sign in</h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">We email you a link. There is no password.</p>
      {google ? (
        <Button type="button" variant="secondary" className="mt-6 w-full" onClick={() => startGoogleSignIn()}>
          Continue with Google
        </Button>
      ) : (
        <p className="mt-6 text-sm text-[var(--text-muted)]">
          Google sign-in is off until a real client id is set.
        </p>
      )}
      <label className="mt-4 block text-sm">
        Email
        <input
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3"
        />
      </label>
      {error ? (
        <p className="mt-3 text-sm text-[var(--loss)]" role="alert">
          {error}
        </p>
      ) : null}
      <Button type="submit" className="mt-4 w-full" loading={loading}>
        Send sign-in link
      </Button>
      <p className="mt-4 text-sm text-[var(--text-muted)]">
        New here? <Link href="/signup">Create an account</Link>
      </p>
    </form>
  );
}
