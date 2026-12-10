import { auth } from "@/auth";
import { prisma } from "@metalbasket/db";
import { summarize, type BasketMetric } from "@metalbasket/shared";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { range = "30d" } = await searchParams;
  const since = rangeStart(range);
  const accounts = await prisma.tradingAccount.findMany({ where: { userId: session.user.id }, select: { id: true } });
  const baskets = await prisma.basket.findMany({
    where: { tradingAccountId: { in: accounts.map((account) => account.id) }, closedAt: { not: null, gte: since } },
    orderBy: { closedAt: "desc" },
    take: 50,
  });
  const metrics: BasketMetric[] = baskets.map((basket) => ({
    netPnl: Number(basket.netPnl ?? 0),
    initialRisk: Number(basket.initialRiskBudget ?? 0),
    openedAt: basket.openedAt.toISOString(),
    closedAt: basket.closedAt?.toISOString() ?? basket.openedAt.toISOString(),
    exitReason: basket.exitReason ?? "",
    signalScore: basket.signalScore,
    metal: basket.metal,
    direction: basket.direction,
  }));
  const summary = summarize(metrics, []);
  const sample = baskets.some((basket) => basket.sampleData);
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Basket history</h1>
      {sample ? <p className="mt-2 text-xs text-[var(--text-muted)]">Sample data. Past results do not guarantee future results.</p> : null}
      <div className="mt-3 flex gap-3 text-sm">
        <Link href="/app/history?range=today">Today</Link>
        <Link href="/app/history?range=7d">7d</Link>
        <Link href="/app/history?range=30d">30d</Link>
        <Link href="/api/history.csv">Export CSV</Link>
      </div>
      {baskets.length === 0 ? (
        <p className="mt-6 text-sm">No baskets closed in this period.</p>
      ) : (
        <>
          <p className="mt-4 text-sm">
            {summary.baskets} baskets · net {summary.netPnl.toFixed(2)} · wins {summary.winRate === null ? "—" : `${Math.round(summary.winRate * 100)}%`}
            {summary.smallSample ? ` · Small sample: ${summary.baskets} baskets. These numbers can change a lot.` : ""}
          </p>
          <ul className="mt-4 space-y-2 text-sm">
            {baskets.map((basket) => (
              <li key={basket.id} className="rounded-[10px] border border-[var(--border)] p-3">
                {basket.closedAt?.toISOString().slice(0, 16)} · {basket.metal} {basket.direction} · {basket.exitReason} · {basket.netPnl?.toString()}
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}

function rangeStart(range: string): Date {
  const now = Date.now();
  if (range === "today") return new Date(now - 24 * 60 * 60 * 1000);
  if (range === "7d") return new Date(now - 7 * 24 * 60 * 60 * 1000);
  return new Date(now - 30 * 24 * 60 * 60 * 1000);
}
