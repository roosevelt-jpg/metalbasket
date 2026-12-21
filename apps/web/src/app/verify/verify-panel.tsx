"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { sendMagicLink } from "@/server/auth-actions";

export function VerifyPanel({ email, consoleMail }: { email: string; consoleMail: boolean }) {
  const [seconds, setSeconds] = useState(60);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  return (
    <section className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-6">
      <h1 className="text-xl font-semibold">Check your email</h1>
      <p className="mt-3 text-sm text-[var(--text-muted)]">
        We sent a sign-in link to <span className="text-[var(--text)]">{email}</span>.
        {consoleMail
          ? " With the console mail transport, the link is printed in the web server log."
          : " Open that email and follow the link to finish signing in."}
      </p>
      <button
        type="button"
        disabled={seconds > 0}
        className="mt-6 min-h-11 text-sm text-[var(--primary)] disabled:text-[var(--text-muted)]"
        onClick={async () => {
          if (!email.includes("@")) return;
          const result = await sendMagicLink(email);
          setMessage(result?.error ?? "Sent again.");
          setSeconds(60);
        }}
      >
        {seconds > 0 ? `Resend in ${seconds}s` : "Resend"}
      </button>
      {message ? <p className="mt-2 text-sm">{message}</p> : null}
      <p className="mt-4 text-sm">
        <Link href="/login">Use a different email</Link>
      </p>
    </section>
  );
}
