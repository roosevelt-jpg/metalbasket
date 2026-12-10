import { auth } from "@/auth";
import { DeviceHostedPanel } from "@/components/hosted/device-hosted-panel";
import { loadHostedStatus, loadOneAccount, prisma } from "@metalbasket/db";
import { LinkHealth, StateBadge } from "@metalbasket/ui";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

export default async function AccountDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; activated?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { id } = await params;
  const { tab = "live", activated } = await searchParams;
  const account = await loadOneAccount({ userId: session.user.id, role: session.user.role }, id);
  if (!account) notFound();
  const row = await prisma.tradingAccount.findUnique({ where: { id: account.id } });
  const hosted = tab === "device" ? await loadHostedStatus(account.id) : null;
  const tabs = ["live", "history", "settings", "device"] as const;
  return (
    <main className="px-4 py-6">
      {activated === "1" ? (
        <p className="mb-3 rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm">
          Access activated. Open the{" "}
          <Link href="/app/setup/guide">setup guide</Link>, generate a pairing code from onboarding or the device tab,
          and log MetalBasket into this MT5 account.
        </p>
      ) : null}
      {account.sampleData ? <p className="mb-3 text-xs text-[var(--text-muted)]">Sample data. Hypothetical. Past or simulated results do not guarantee future results.</p> : null}
      <h1 className="text-2xl font-semibold">{account.login}</h1>
      <p className="mt-1 text-sm text-[var(--text-muted)]">{account.server} · {account.accountType} · {account.referralStatus}</p>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
        <LinkHealth lastSeenAt={account.lastSeenAt} />
        <span>EA {account.eaVersion ?? "—"}</span>
        <Link href={`/app/accounts/${account.id}/go-live`}>Go live</Link>
      </div>
      <div className="mt-4 flex gap-3 overflow-x-auto text-sm">
        {tabs.map((item) => (
          <Link key={item} href={`/app/accounts/${account.id}?tab=${item}`} className={tab === item ? "font-medium" : "text-[var(--text-muted)]"}>
            {item}
          </Link>
        ))}
      </div>
      {tab === "device" ? (
        <section className="mt-6 text-sm">
          <p>Link {account.linkVersion ?? "—"} · terminal {account.terminalBuild ?? "—"}</p>
          <p className="mt-2">{account.paired ? "Paired" : "Not paired"}</p>
          {hosted ? (
            <DeviceHostedPanel
              accountId={account.id}
              plan={row?.plan ?? "SELF_INSTALL"}
              hostedPlanEnabled={hosted.hostedPlanEnabled}
              credentialStored={hosted.credentialStored}
              instanceStatus={hosted.instance?.status ?? null}
              hostRegion={hosted.instance?.host?.region ?? null}
              brokerPingMs={hosted.instance?.host?.brokerPingMs ?? null}
              uptimeStartedAt={hosted.instance?.startedAt ?? null}
              lastRestartReason={hosted.instance?.lastRestartReason ?? null}
              subscription={hosted.subscription}
            />
          ) : null}
        </section>
      ) : tab === "history" ? (
        <p className="mt-6 text-sm"><Link href={`/app/history?account=${account.id}`}>Open basket history</Link></p>
      ) : tab === "settings" ? (
        <p className="mt-6 text-sm"><Link href={`/app/accounts/${account.id}/settings`}>Risk settings</Link></p>
      ) : (
        <section className="mt-6">
          <StateBadge state={account.guardState ?? "OFFLINE"} />
          <p className="mt-3 text-sm">Equity {account.equity ?? "—"}</p>
          <PositionTable positions={account.positions} />
        </section>
      )}
    </main>
  );
}

function PositionTable({ positions }: { positions: { id: string; symbol: string; direction: string; volume: string; profit: string; basketCycleId: string | null }[] }) {
  if (positions.length === 0) return <p className="mt-4 text-sm">No open positions. The bot opens a basket when it sees a fresh signal.</p>;
  return (
    <table className="mt-4 w-full text-left text-sm">
      <thead><tr><th>Symbol</th><th>Direction</th><th>Volume</th><th>P&L</th><th>Basket</th></tr></thead>
      <tbody>
        {positions.map((position) => (
          <tr key={position.id}><td>{position.symbol}</td><td>{position.direction}</td><td>{position.volume}</td><td>{position.profit}</td><td>{position.basketCycleId}</td></tr>
        ))}
      </tbody>
    </table>
  );
}
