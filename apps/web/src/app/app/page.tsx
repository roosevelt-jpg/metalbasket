import { auth } from "@/auth";
import { loadDailyPnlCalendar, loadDashboard } from "@metalbasket/db";
import {
  Banner,
  EmptyState,
  EquityChart,
  LinkHealth,
  PnLText,
  PnlCalendar,
  RiskMeter,
  StatCard,
  StateBadge,
} from "@metalbasket/ui";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LiveRefresh } from "./live-refresh";

export default async function OverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const params = await searchParams;
  const now = new Date();
  const year = Number(params.year) || now.getUTCFullYear();
  const month = Number(params.month) || now.getUTCMonth() + 1;
  const [accounts, calendar] = await Promise.all([
    loadDashboard({ userId: session.user.id, role: session.user.role }),
    loadDailyPnlCalendar({ userId: session.user.id, role: session.user.role, year, month }),
  ]);
  const account = accounts[0];
  if (!account) {
    return (
      <div className="p-6">
        <EmptyState title="Connect your terminal" action={<Link href="/onboarding">Continue setup</Link>} />
      </div>
    );
  }
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  return (
    <div className={account.notice?.grey ? "opacity-70" : undefined}>
      {account.sampleData ? <SampleBanner /> : null}
      {account.notice ? <Banner tone={account.notice.tone}>{account.notice.text} <Link href="/app/setup/guide">Troubleshooting</Link></Banner> : null}
      <div className="flex flex-wrap items-center gap-3 px-4 py-4">
        <Link href={`/app/accounts/${account.id}`} className="font-medium text-[var(--text)] no-underline">{account.login}</Link>
        <span className="text-xs">{account.accountType}</span>
        <LinkHealth lastSeenAt={account.lastSeenAt} />
        <StateBadge state={account.guardState ?? "OFFLINE"} />
        <LiveRefresh accountId={account.id} initialEquity={account.equity} />
        <Link href="/app/telegram" className="text-sm text-[var(--text-muted)]">
          Telegram alerts
        </Link>
      </div>
      {!account.paired ? (
        <div className="px-4">
          <EmptyState title="Connect your terminal" action={<Link href="/onboarding">Pair on step 5</Link>} />
        </div>
      ) : null}
      <div className="grid gap-3 px-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Equity" value={account.equity ?? "—"} />
        <StatCard label="Today's P&L (bot)" value={account.dailyPnl ?? "—"} />
        <StatCard label="Open basket P&L" value={account.openBasketPnl ?? "—"} />
        <StatCard label="Margin level" value={account.marginLevel ? `${account.marginLevel}%` : "—"} />
      </div>
      <div className="grid gap-4 px-4 py-4 lg:grid-cols-3">
        <RiskMeter label="Daily loss used" used={Math.abs(Number(account.dailyPnl ?? 0))} limit={150} />
        <RiskMeter label="Drawdown vs halt" used={Number(account.drawdownPct ?? 0)} limit={4} />
        <RiskMeter label="Combined gold and silver risk" used={Number(account.openRiskPct ?? 0)} limit={0.4} />
      </div>
      <div className="grid gap-3 px-4 md:grid-cols-2">
        <MetalCard name="Gold" state={account.goldState} />
        <MetalCard name="Silver" state={account.silverState} />
      </div>
      <div className="px-4 py-4">
        <EquityChart data={account.chart} />
      </div>
      <div className="space-y-3 px-4 py-2">
        <div className="flex flex-wrap gap-3 text-sm">
          <Link href={`/app?year=${prevYear}&month=${prevMonth}`}>← Previous month</Link>
          <Link href={`/app?year=${nextYear}&month=${nextMonth}`}>Next month →</Link>
        </div>
        <PnlCalendar
          year={calendar.year}
          month={calendar.month}
          days={calendar.days}
          sampleData={calendar.sampleData}
          totals={calendar.totals}
        />
      </div>
      <div className="px-4 pb-8 text-sm">
        <Link href="/app/history">View all baskets</Link>
        {account.dailyPnl ? <span className="ml-4"><PnLText value={Number(account.dailyPnl)} /></span> : null}
      </div>
    </div>
  );
}

function SampleBanner() {
  return (
    <p className="bg-[var(--surface-2)] px-4 py-2 text-xs text-[var(--text-muted)]">
      Sample data. Hypothetical. Past or simulated results do not guarantee future results.
    </p>
  );
}

function MetalCard({ name, state }: { name: string; state: string | null }) {
  return (
    <article className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-4">
      <h2 className="font-medium">{name}</h2>
      <div className="mt-2"><StateBadge state={state ?? "OFFLINE"} /></div>
    </article>
  );
}
