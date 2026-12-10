"use client";

import { Button } from "@metalbasket/ui";
import Link from "next/link";
import { useMemo, useState } from "react";
import { COUNTRIES } from "@/data/countries";
import { signUp, startGoogleSignIn } from "@/server/auth-actions";

const CONSENTS = [
  { key: "terms", label: "Terms", href: "/terms", text: "Draft terms. Counsel must approve the final wording before anyone goes live." },
  { key: "privacy", label: "Privacy", href: "/privacy", text: "Draft privacy notice. Telemetry is kept so you can see your own account." },
  {
    key: "risk",
    label: "Risk disclosure",
    href: "/risk",
    text: "Trading leveraged gold and silver CFDs can lose money, including more than you expect. This software does not provide investment advice, and no result is guaranteed.",
  },
  {
    key: "referral",
    label: "Referral disclosure",
    href: "/risk",
    text: "We receive a rebate from PU Prime based on your trading volume. The bot is not tuned to increase that rebate.",
  },
] as const;

export function SignupForm({ google }: { google: boolean }) {
  const [email, setEmail] = useState("");
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState("");
  const [checks, setChecks] = useState({ terms: false, privacy: false, risk: false, referral: false });
  const [sheet, setSheet] = useState<(typeof CONSENTS)[number] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const countries = useMemo(
    () => COUNTRIES.filter((item) => item.name.toLowerCase().includes(query.toLowerCase())),
    [query],
  );
  const ready = checks.terms && checks.privacy && checks.risk && checks.referral && country && email;

  return (
    <form
      className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6"
      onSubmit={async (event) => {
        event.preventDefault();
        setLoading(true);
        setError("");
        const result = await signUp({ email, country, ...checks });
        if (result && !result.ok) {
          setError(result.error);
          setLoading(false);
        }
      }}
    >
      <Link href="/" className="text-sm font-semibold text-[var(--text)] no-underline">
        MetalBasket
      </Link>
      <h1 className="mt-4 text-xl font-semibold">Create your free account</h1>
      {google ? (
        <Button type="button" variant="secondary" className="mt-6 w-full" onClick={() => startGoogleSignIn()}>
          Continue with Google
        </Button>
      ) : (
        <p className="mt-6 text-sm text-[var(--text-muted)]">Google sign-in is off until a real client id is set.</p>
      )}
      <label className="mt-4 block text-sm">
        Email
        <input
          type="email"
          required
          value={email}
          onBlur={() => email && !email.includes("@") && setError("Enter a valid email.")}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3"
        />
      </label>
      <label className="mt-4 block text-sm">
        Country
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search"
          className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3"
        />
      </label>
      <select
        required
        value={country}
        onChange={(event) => setCountry(event.target.value)}
        className="mt-2 min-h-11 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3"
      >
        <option value="">Choose a country</option>
        {countries.map((item) => (
          <option key={item.code} value={item.code}>
            {item.name}
          </option>
        ))}
      </select>
      <div className="mt-4 space-y-3">
        {CONSENTS.map((item) => (
          <label key={item.key} className="flex min-h-11 items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4"
              checked={checks[item.key]}
              onChange={(event) => setChecks((current) => ({ ...current, [item.key]: event.target.checked }))}
            />
            <span>
              I accept the {item.label}.{" "}
              <button type="button" className="text-[var(--primary)]" onClick={() => setSheet(item)}>
                Read
              </button>
            </span>
          </label>
        ))}
      </div>
      {error ? (
        <p className="mt-3 text-sm text-[var(--loss)]" role="alert">
          {error}
        </p>
      ) : null}
      <Button type="submit" className="mt-4 w-full" loading={loading} disabled={!ready}>
        Create account
      </Button>
      <p className="mt-4 text-sm text-[var(--text-muted)]">
        Already registered? <Link href="/login">Sign in</Link>
      </p>
      {sheet ? (
        <aside className="fixed inset-y-0 right-0 z-20 w-[min(420px,100%)] overflow-auto border-l border-[var(--border)] bg-[var(--surface)] p-6 shadow-lg">
          <h2 className="text-lg font-semibold">{sheet.label}</h2>
          <p className="mt-3 text-sm leading-6 text-[var(--text-muted)]">{sheet.text}</p>
          <Link className="mt-4 inline-block text-sm" href={sheet.href}>
            Open the full page
          </Link>
          <button type="button" className="mt-6 block text-sm" onClick={() => setSheet(null)}>
            Close
          </button>
        </aside>
      ) : null}
    </form>
  );
}
