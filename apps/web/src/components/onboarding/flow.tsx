"use client";

import { Stepper } from "@metalbasket/ui";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  generatePairingCode,
  logReferralClick,
  markStripeCheckoutReturned,
  recordCompatibilityCheck,
  startCardCheckout,
  submitTradingAccount,
  submitUsdtPayment,
} from "@/server/onboarding-actions";

type Account = {
  login: string;
  server: string;
  accountType: string;
  accessPath: "REFERRAL" | "PAID";
  rejectionReason: string | null;
};

export function OnboardingFlow({
  stepId,
  title,
  labels,
  index,
  referralUrl,
  disclosure,
  instructions,
  priceUsd,
  wallet,
  network,
  stripeLinkConfigured,
  sampleCheckout,
  account,
  choice,
  activated,
}: {
  stepId: string;
  title: string;
  labels: string[];
  index: number;
  referralUrl: string;
  disclosure: string;
  instructions: string;
  priceUsd: number;
  wallet: string;
  network: string;
  stripeLinkConfigured: boolean;
  sampleCheckout: boolean;
  account: Account | null;
  choice: "REFERRAL" | "PAID" | null;
  activated?: boolean;
}) {
  const [phase, setPhase] = useState(stepId);
  // Choosing a path only changes the query string. Keep the visible step in
  // sync, otherwise the heading updates and the old access cards stay put.
  useEffect(() => {
    setPhase(stepId);
  }, [stepId]);
  const [error, setError] = useState<string | null>(null);
  const [check, setCheck] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [payment, setPayment] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const path = account?.accessPath ?? choice ?? "REFERRAL";
  const shownIndex = phase === "submit" && stepId === "open" ? 1 : phase === "submit" && stepId === "compatibility" ? 1 : index;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8 lg:flex-row">
      <div className="lg:hidden">
        <p className="text-sm text-[var(--text-muted)]">Step {Math.min(shownIndex + 1, labels.length)} of {labels.length}</p>
      </div>
      <aside className="hidden w-[280px] shrink-0 lg:block">
        <Stepper steps={labels.map((label) => ({ id: label, label }))} current={shownIndex} vertical />
      </aside>
      <section className="min-w-0 flex-1 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-6">
        <h1 className="text-2xl font-semibold">{phase === "submit" ? "Submit MT5 account" : title}</h1>
        {error ? <p className="mt-4 rounded-md border border-[var(--loss)] px-3 py-2 text-sm">{error}</p> : null}
        {phase === "choose" ? <Choose priceUsd={priceUsd} disclosure={disclosure} /> : null}
        {phase === "open" ? (
          <OpenReferral
            url={referralUrl}
            disclosure={disclosure}
            instructions={instructions}
            busy={busy}
            onOpen={async () => {
              setBusy(true);
              await logReferralClick();
              setBusy(false);
              window.open(referralUrl, "_blank", "noopener,noreferrer");
            }}
            onContinue={() => setPhase("submit")}
          />
        ) : null}
        {phase === "compatibility" ? (
          <Compatibility
            busy={busy}
            result={check}
            onSubmit={async (formData) => {
              setBusy(true);
              setError(null);
              const result = await recordCompatibilityCheck(formData);
              setBusy(false);
              if (result.error) setError(result.error);
              else setCheck(result.result ?? null);
            }}
            onContinue={() => setPhase("submit")}
          />
        ) : null}
        {phase === "submit" ? (
          <SubmitForm
            path={path}
            account={account}
            busy={busy}
            onSubmit={async (formData) => {
              setBusy(true);
              setError(null);
              const result = await submitTradingAccount(formData);
              setBusy(false);
              if (result.error) setError(result.error);
              else window.location.assign("/onboarding");
            }}
          />
        ) : null}
        {phase === "verification" ? (
          <Verification account={account} onEdit={() => setPhase("submit")} />
        ) : null}
        {phase === "payment" ? (
          <Payment
            priceUsd={priceUsd}
            wallet={wallet}
            network={network}
            stripeLinkConfigured={stripeLinkConfigured}
            sampleCheckout={sampleCheckout}
            account={account}
            status={payment}
            busy={busy}
            onCard={async () => {
              setBusy(true);
              setError(null);
              const result = await startCardCheckout();
              setBusy(false);
              if (result.error) setError(result.error);
              else if (result.url) window.location.assign(result.url);
            }}
            onStripeReturn={async () => {
              setBusy(true);
              setError(null);
              const result = await markStripeCheckoutReturned();
              setBusy(false);
              if (result.error) setError(result.error);
              else if (result.redirectTo && result.status === "CONFIRMED") {
                window.location.assign(result.redirectTo);
              } else setPayment(result.status ?? "PENDING");
            }}
            onUsdt={async (formData) => {
              setBusy(true);
              setError(null);
              const result = await submitUsdtPayment(formData);
              setBusy(false);
              if (result.error) setError(result.error);
              else setPayment(result.status ?? "NEEDS_REVIEW");
            }}
          />
        ) : null}
        {phase === "install" || phase === "pair" ? (
          <Install
            code={code}
            busy={busy}
            activated={activated}
            onCode={async () => {
              setBusy(true);
              setError(null);
              const result = await generatePairingCode();
              setBusy(false);
              if (result.error) setError(result.error);
              else setCode(result.code ?? null);
            }}
          />
        ) : null}
        <p className="mt-8 text-sm">
          <Link href="/support">Need help?</Link>
        </p>
      </section>
    </div>
  );
}

function Choose({ priceUsd, disclosure }: { priceUsd: number; disclosure: string }) {
  return (
    <div className="mt-6 grid gap-4 md:grid-cols-2">
      <Link href="/onboarding?path=referral" className="rounded-[10px] border border-[var(--border)] p-5 no-underline">
        <h2 className="text-lg font-semibold text-[var(--text)]">PU Prime account opened through our link</h2>
        <p className="mt-2 font-medium text-[var(--text)]">Free</p>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{disclosure}</p>
      </Link>
      <Link href="/onboarding?path=paid" className="rounded-[10px] border border-[var(--border)] p-5 no-underline">
        <h2 className="text-lg font-semibold text-[var(--text)]">Your own broker</h2>
        <p className="mt-2 font-medium text-[var(--text)]">${priceUsd} one-time</p>
        <p className="mt-2 text-sm text-[var(--text-muted)]">Card or USDT. Hedging accounts only.</p>
      </Link>
    </div>
  );
}

function OpenReferral({
  url,
  disclosure,
  instructions,
  busy,
  onOpen,
  onContinue,
}: {
  url: string;
  disclosure: string;
  instructions: string;
  busy: boolean;
  onOpen: () => void;
  onContinue: () => void;
}) {
  const [checked, setChecked] = useState(false);
  return (
    <div className="mt-4 text-sm leading-7">
      <p className="whitespace-pre-wrap text-[var(--text-muted)]">{instructions}</p>
      <button type="button" disabled={busy} className="mt-4 min-h-12 rounded-md bg-[var(--primary)] px-5 font-medium text-[var(--on-primary)]" onClick={onOpen}>
        Open PU Prime account
      </button>
      <p className="mt-3 text-[var(--text-muted)]">{disclosure}</p>
      <p className="mt-1 break-all text-xs">{url}</p>
      <label className="mt-4 flex min-h-11 items-center gap-3">
        <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
        I registered using this link
      </label>
      <button type="button" disabled={!checked} className="mt-3 min-h-11 rounded-md border border-[var(--border)] px-4" onClick={onContinue}>
        Continue
      </button>
    </div>
  );
}

function Compatibility({
  busy,
  result,
  onSubmit,
  onContinue,
}: {
  busy: boolean;
  result: string | null;
  onSubmit: (formData: FormData) => void;
  onContinue: () => void;
}) {
  return (
    <form action={onSubmit} className="mt-4 space-y-3 text-sm">
      <p>Download the checker, run it on the Windows PC where MT5 is installed, and paste the code it prints. The script does not connect to a broker.</p>
      <a href="/checker/metalbasket-check.ps1" download>Download checker script</a>
      <label className="block">MT5 login<input name="login" required pattern="\d{5,12}" className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" /></label>
      <label className="block">Server<input name="server" required className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" /></label>
      <label className="block">Check code<input name="code" required className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" /></label>
      <button disabled={busy} className="min-h-11 rounded-md bg-[var(--primary)] px-4 text-[var(--on-primary)]" type="submit">Check</button>
      {result ? <p>Result: {result}. {result === "UNSUPPORTED" ? "A netting account cannot run this EA." : "You can submit the account."}</p> : null}
      {result && result !== "UNSUPPORTED" ? (
        <button type="button" className="ml-3 min-h-11 rounded-md border border-[var(--border)] px-4" onClick={onContinue}>Continue</button>
      ) : null}
    </form>
  );
}

function SubmitForm({
  path,
  account,
  busy,
  onSubmit,
}: {
  path: "REFERRAL" | "PAID";
  account: Account | null;
  busy: boolean;
  onSubmit: (formData: FormData) => void;
}) {
  const [summary, setSummary] = useState<FormData | null>(null);
  if (summary) {
    return (
      <form action={onSubmit} className="mt-4 text-sm">
        <p>Login {String(summary.get("login"))} on {String(summary.get("server"))}, {String(summary.get("accountType"))}.</p>
        <input type="hidden" name="login" value={String(summary.get("login"))} />
        <input type="hidden" name="server" value={String(summary.get("server"))} />
        <input type="hidden" name="accountType" value={String(summary.get("accountType"))} />
        <input type="hidden" name="path" value={path} />
        <button disabled={busy} className="mt-4 min-h-11 rounded-md bg-[var(--primary)] px-4 text-[var(--on-primary)]" type="submit">Submit</button>
        <button type="button" className="ml-3 min-h-11" onClick={() => setSummary(null)}>Back</button>
      </form>
    );
  }
  return (
    <form
      className="mt-4 space-y-3 text-sm"
      onSubmit={(event) => {
        event.preventDefault();
        setSummary(new FormData(event.currentTarget));
      }}
    >
      <label className="block">MT5 login<input name="login" required pattern="\d{5,12}" defaultValue={account?.login ?? ""} className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" /></label>
      <label className="block">
        Server
        <select name="server" required defaultValue={account?.server ?? "PUPrime-Demo"} className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3">
          <option>PUPrime-Demo</option>
          <option>PUPrime-Live</option>
          <option>Other-Demo</option>
        </select>
      </label>
      <fieldset>
        <legend>Account type</legend>
        <label className="mr-4"><input type="radio" name="accountType" value="DEMO" defaultChecked={account?.accountType !== "LIVE"} /> Demo</label>
        <label><input type="radio" name="accountType" value="LIVE" defaultChecked={account?.accountType === "LIVE"} /> Live</label>
      </fieldset>
      <button className="min-h-11 rounded-md bg-[var(--primary)] px-4 text-[var(--on-primary)]" type="submit">Review</button>
    </form>
  );
}

function Verification({ account, onEdit }: { account: Account | null; onEdit: () => void }) {
  return (
    <div className="mt-4 text-sm leading-7">
      {account?.rejectionReason ? (
        <p className="rounded-md border border-[var(--warning)] px-3 py-2">Rejected: {account.rejectionReason}</p>
      ) : (
        <p>Waiting for verification. This usually takes up to 24 hours. Sample data in the admin queue is not a decision on your account.</p>
      )}
      {account ? <p className="mt-3">Submitted login {account.login} on {account.server}.</p> : null}
      <button type="button" className="mt-4 min-h-11 rounded-md border border-[var(--border)] px-4" onClick={onEdit}>Update details</button>
    </div>
  );
}

function Payment({
  priceUsd,
  wallet,
  network,
  stripeLinkConfigured,
  sampleCheckout,
  account,
  status,
  busy,
  onCard,
  onStripeReturn,
  onUsdt,
}: {
  priceUsd: number;
  wallet: string;
  network: string;
  stripeLinkConfigured: boolean;
  sampleCheckout: boolean;
  account: Account | null;
  status: string | null;
  busy: boolean;
  onCard: () => void;
  onStripeReturn: () => void;
  onUsdt: (formData: FormData) => void;
}) {
  const [tab, setTab] = useState<"card" | "usdt">("card");
  return (
    <div className="mt-4 text-sm">
      <p className="font-medium">Checkout · MT5 {account?.login ?? ""} · ${priceUsd} one-time</p>
      <p className="mt-1 text-[var(--text-muted)]">Choose how you want to pay. After confirmation your account activates and you can pair the EA.</p>
      {sampleCheckout ? (
        <p className="mt-2 text-xs text-[var(--text-muted)]">Sample checkout details. Not a live wallet or Stripe link until admin replaces them.</p>
      ) : null}
      <div className="mt-4 flex gap-2 border-b border-[var(--border)] pb-2">
        <button
          type="button"
          className={`min-h-11 rounded-[10px] px-3 ${tab === "card" ? "bg-[var(--surface-2)] font-medium" : ""}`}
          onClick={() => setTab("card")}
        >
          Card (Stripe)
        </button>
        <button
          type="button"
          className={`min-h-11 rounded-[10px] px-3 ${tab === "usdt" ? "bg-[var(--surface-2)] font-medium" : ""}`}
          onClick={() => setTab("usdt")}
        >
          USDT
        </button>
      </div>
      {tab === "card" ? (
        <div className="mt-4 space-y-3">
          <p>You will be redirected to the admin Stripe payment link to pay ${priceUsd}.</p>
          <button
            type="button"
            disabled={busy || !stripeLinkConfigured}
            className="min-h-11 rounded-md bg-[var(--primary)] px-4 text-[var(--on-primary)] disabled:opacity-50"
            onClick={onCard}
          >
            Pay ${priceUsd} with Stripe
          </button>
          {!stripeLinkConfigured ? (
            <p className="text-xs text-[var(--text-muted)]">Stripe link not configured yet. Use USDT or ask support.</p>
          ) : null}
          <button type="button" disabled={busy} className="block min-h-11 underline" onClick={onStripeReturn}>
            I finished paying — check status
          </button>
        </div>
      ) : (
        <form action={onUsdt} className="mt-4 space-y-4">
          <p>
            Send exactly <strong>${priceUsd} USDT</strong> on network <strong>{network}</strong> to the wallet below,
            then paste the transaction hash.
          </p>
          <div className="flex flex-wrap items-start gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/api/checkout/usdt-qr"
              alt={`QR code for USDT wallet on ${network}`}
              width={160}
              height={160}
              className="rounded-[10px] border border-[var(--border)] bg-white p-2"
            />
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-xs uppercase tracking-wide text-[var(--text-muted)]">Network</p>
              <p className="font-medium">{network}</p>
              <p className="text-xs uppercase tracking-wide text-[var(--text-muted)]">Wallet address</p>
              <p className="break-all font-mono text-xs">{wallet}</p>
            </div>
          </div>
          <label className="block">
            Transaction hash
            <input
              name="txHash"
              required
              pattern="[0-9a-fA-F]{64}"
              className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3"
            />
          </label>
          <button disabled={busy} className="min-h-11 rounded-md bg-[var(--primary)] px-4 text-[var(--on-primary)]" type="submit">
            I&apos;ve sent USDT
          </button>
        </form>
      )}
      {status ? (
        <p className="mt-4">
          Payment status: {status}.
          {status === "CONFIRMED"
            ? " Access is active — continue to install."
            : " Staff confirms USDT (or Stripe webhook) before activation."}
        </p>
      ) : null}
      <p className="mt-4">
        <Link href="/terms">Refund policy</Link>
      </p>
    </div>
  );
}

function Install({
  code,
  busy,
  activated,
  onCode,
}: {
  code: string | null;
  busy: boolean;
  activated?: boolean;
  onCode: () => void;
}) {
  return (
    <div className="mt-4 text-sm leading-7">
      {activated ? (
        <p className="rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2">
          Payment confirmed. Your account is activated. Generate a pairing code and log the EA into this MT5 account.
        </p>
      ) : null}
      <p className="mt-3">Run it on your own PC or VPS. You keep your MT5 password. Hosted terminals stay off until legal sign-off.</p>
      <p className="mt-3">
        <Link href="/app/setup/guide">Open the setup guide</Link>
        {" · "}
        <Link href="/app/accounts">Go to my account</Link>
      </p>
      <button type="button" disabled={busy} className="mt-4 min-h-11 rounded-md bg-[var(--primary)] px-4 text-[var(--on-primary)]" onClick={onCode}>
        Generate pairing code
      </button>
      {code ? <p className="mt-4 font-mono text-2xl">{code}</p> : null}
      {code ? <p>Paste this into MetalLink. It expires in 15 minutes and is not shown again. Then log in to your EA / MT5 account as usual.</p> : null}
    </div>
  );
}
