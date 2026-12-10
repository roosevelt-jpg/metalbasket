"use client";

import { Button } from "@metalbasket/ui";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { verifySecondFactor } from "@/server/auth-actions";

export default function TwoFactorPage() {
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [recovery, setRecovery] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState("");
  const [error, setError] = useState("");
  const [shake, setShake] = useState(false);
  const [loading, setLoading] = useState(false);
  const { update } = useSession();
  const router = useRouter();

  async function submit(code: string) {
    setLoading(true);
    setError("");
    const result = await verifySecondFactor({ code, recovery });
    if (!result.ok) {
      setError(result.error);
      setShake(Boolean(result.shake));
      setLoading(false);
      return;
    }
    await update({ twoFactorVerified: true });
    router.push("/onboarding");
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[420px] items-center px-4">
      <form
        className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-6"
        onSubmit={(event) => {
          event.preventDefault();
          void submit(recovery ? recoveryCode : digits.join(""));
        }}
      >
        <h1 className="text-xl font-semibold">Two-factor check</h1>
        {recovery ? (
          <label className="mt-4 block text-sm">
            Recovery code
            <input
              value={recoveryCode}
              onChange={(event) => setRecoveryCode(event.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3 font-mono"
            />
          </label>
        ) : (
          <div className={`mt-4 flex gap-2 ${shake ? "animate-pulse" : ""}`}>
            {digits.map((digit, index) => (
              <input
                key={index}
                inputMode="numeric"
                maxLength={1}
                aria-label={`Digit ${index + 1}`}
                value={digit}
                className="h-12 w-10 rounded-md border border-[var(--border)] bg-[var(--bg)] text-center font-mono"
                onChange={(event) => {
                  const next = [...digits];
                  next[index] = event.target.value.replace(/\D/g, "").slice(-1);
                  setDigits(next);
                  const sibling = event.target.nextElementSibling;
                  if (next[index] && sibling instanceof HTMLInputElement) sibling.focus();
                }}
              />
            ))}
          </div>
        )}
        {error ? (
          <p className="mt-3 text-sm text-[var(--loss)]" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" className="mt-4 w-full" loading={loading}>
          Continue
        </Button>
        <button type="button" className="mt-4 text-sm text-[var(--primary)]" onClick={() => setRecovery((value) => !value)}>
          {recovery ? "Use an authenticator code" : "Use a recovery code"}
        </button>
      </form>
    </main>
  );
}
