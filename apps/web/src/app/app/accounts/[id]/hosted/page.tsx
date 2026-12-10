import { auth } from "@/auth";
import { connectHostedBlockedAction, selectRunPlanAction } from "@/server/hosted-actions";
import { loadHostedStatus, prisma } from "@metalbasket/db";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

export default async function HostedConnectPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { id } = await params;
  const account = await prisma.tradingAccount.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!account) notFound();
  const status = await loadHostedStatus(account.id);
  const fee = await prisma.appSetting.findUnique({ where: { key: "HOSTED_FEE_USD" } });
  const feeUsd = typeof fee?.value === "number" ? fee.value : 50;

  return (
    <main className="px-4 py-6">
      <p className="text-sm text-[var(--text-muted)]">
        <Link href={`/app/accounts/${account.id}?tab=device`}>← Device</Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">Hosted plan</h1>
      <p className="mt-2 max-w-xl text-sm text-[var(--text-muted)]">
        On hosted, MetalBasket would run a dedicated MT5 terminal for login {account.mt5Login} on our Windows fleet.
        The plan stays behind legal sign-off. This page never collects an MT5 password while the flag is off.
      </p>

      <section className="mt-8 max-w-xl">
        <h2 className="text-lg font-medium">1. Plan choice</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">Self-install keeps the password on your machine. Hosted is unavailable until enabled.</p>
        <form action={selectRunPlanAction} className="mt-3 flex flex-wrap gap-3">
          <input type="hidden" name="accountId" value={account.id} />
          <button type="submit" name="plan" value="SELF_INSTALL" className="min-h-11 rounded-[10px] border border-[var(--border)] px-4 text-sm">
            Self-install
          </button>
          <button type="submit" name="plan" value="HOSTED" className="min-h-11 rounded-[10px] border border-[var(--border)] px-4 text-sm opacity-60">
            Hosted (${feeUsd}/mo) — gated
          </button>
        </form>
        <p className="mt-2 text-xs">Current plan: {account.plan}. HOSTED_PLAN_ENABLED={String(status.hostedPlanEnabled)}</p>
      </section>

      <section className="mt-10 max-w-xl">
        <h2 className="text-lg font-medium">2. Authorisation</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          When the plan is on, you would confirm: “I authorise MetalBasket to run my MT5 account on its servers”
          (ConsentRecord kind HOSTED_AUTHORISATION). Marketing will not call this “managed accounts” without counsel approval.
        </p>
        <label className="mt-3 flex items-start gap-2 text-sm opacity-60">
          <input type="checkbox" disabled name="authorised" />
          <span>I authorise MetalBasket to run my MT5 account on its servers (disabled while gated).</span>
        </label>
      </section>

      <section className="mt-10 max-w-xl">
        <h2 className="text-lg font-medium">3. MT5 details</h2>
        <p className="mt-1 text-sm">Login {account.mt5Login} · Server {account.mt5Server}</p>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Master password entry is omitted while HOSTED_PLAN_ENABLED is false. Never enter a broker portal or email password here.
        </p>
        <form action={connectHostedBlockedAction} className="mt-3">
          <input type="hidden" name="accountId" value={account.id} />
          <button type="submit" className="min-h-11 rounded-[10px] bg-[var(--text)] px-4 text-sm text-[var(--bg)] opacity-70">
            Continue (blocked)
          </button>
        </form>
      </section>

      <section className="mt-10 max-w-xl">
        <h2 className="text-lg font-medium">4. Starting timeline</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-[var(--text-muted)]">
          <li>Queued</li>
          <li>Starting terminal</li>
          <li>Logging in</li>
          <li>EA running / Connected</li>
        </ol>
        <p className="mt-2 text-sm">
          Instance status: {status.instance?.status ?? "none"} · Credential stored: {status.credentialStored ? "yes" : "no"}
        </p>
      </section>
    </main>
  );
}
