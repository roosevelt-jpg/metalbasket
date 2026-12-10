import { auth } from "@/auth";
import { prisma } from "@metalbasket/db";
import { summarize, type BasketMetric, type DayMetric } from "@metalbasket/shared";
import { StatCard } from "@metalbasket/ui";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function PerformancePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const accounts = await prisma.tradingAccount.findMany({ where: { userId: session.user.id }, select: { id: true } });
  const ids = accounts.map((account) => account.id);
  const [baskets, days] = await Promise.all([
    prisma.basket.findMany({ where: { tradingAccountId: { in: ids }, closedAt: { not: null } } }),
    prisma.dailyStat.findMany({ where: { tradingAccountId: { in: ids } }, orderBy: { date: "asc" } }),
  ]);
  if (baskets.length === 0) {
    return (
      <main className="px-4 py-6">
        <p className="text-sm">No closed baskets yet. <Link href="/app">Back to overview</Link></p>
      </main>
    );
  }
  const summary = summarize(
    baskets.map((basket): BasketMetric => ({
      netPnl: Number(basket.netPnl ?? 0),
      initialRisk: Number(basket.initialRiskBudget ?? 0),
      openedAt: basket.openedAt.toISOString(),
      closedAt: basket.closedAt?.toISOString() ?? basket.openedAt.toISOString(),
      exitReason: basket.exitReason ?? "",
      signalScore: basket.signalScore,
      metal: basket.metal,
      direction: basket.direction,
    })),
    days.map((day): DayMetric => ({
      date: day.date.toISOString().slice(0, 10),
      startEquity: Number(day.startEquity),
      endEquity: Number(day.endEquity),
      netDeposits: Number(day.netDeposits),
    })),
  );
  const sample = baskets.some((basket) => basket.sampleData);
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Performance</h1>
      <p className="mt-2 text-xs text-[var(--text-muted)]">Past results do not guarantee future results.{sample ? " Sample data." : ""}</p>
      {summary.smallSample ? <p className="mt-3 text-sm">Small sample: {summary.baskets} baskets. These numbers can change a lot.</p> : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Net P&L" value={summary.netPnl.toFixed(2)} />
        <StatCard label="Win rate" value={summary.winRate === null ? "—" : `${Math.round(summary.winRate * 100)}%`} />
        <StatCard label="Profit factor" value={summary.profitFactor === null ? "—" : summary.profitFactor.toFixed(2)} />
        <StatCard label="Max drawdown" value={summary.maxDrawdownPct === null ? "—" : `${(summary.maxDrawdownPct * 100).toFixed(2)}%`} />
      </div>
    </main>
  );
}
