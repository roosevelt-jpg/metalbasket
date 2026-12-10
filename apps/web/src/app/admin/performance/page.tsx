import { auth } from "@/auth";
import { prisma } from "@metalbasket/db";
import { redirect } from "next/navigation";

export default async function FleetPerformancePage() {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") redirect("/admin");
  const accounts = await prisma.tradingAccount.findMany({
    include: {
      dailyStats: { orderBy: { date: "asc" } },
      baskets: { where: { closedAt: { not: null } } },
      user: { select: { email: true } },
    },
  });
  const returns = accounts
    .map((account) => {
      const first = account.dailyStats[0];
      const last = account.dailyStats.at(-1);
      const start = first ? Number(first.startEquity) : 0;
      const end = last ? Number(last.endEquity) : start;
      const ret = start > 0 ? (end - start) / start : null;
      const drawdown = account.dailyStats.reduce((worst, day) => Math.max(worst, Number(day.maxDrawdownPct)), 0);
      return { id: account.id, email: account.user.email, login: account.mt5Login, ret, drawdown, baskets: account.baskets.length, sample: account.baskets.some((basket) => basket.sampleData) };
    })
    .filter((row) => row.ret !== null);
  const sorted = [...returns].sort((a, b) => (a.ret ?? 0) - (b.ret ?? 0));
  const values = sorted.map((row) => row.ret ?? 0);
  const profitable = values.filter((value) => value > 0).length;
  const bands = [0, 60, 70, 80, 90].map((floor, index, floors) => {
    const ceiling = floors[index + 1] ?? 101;
    const baskets = accounts.flatMap((account) => account.baskets).filter((basket) => {
      const score = basket.signalScore ?? -1;
      return score >= floor && score < ceiling;
    });
    const wins = baskets.filter((basket) => Number(basket.netPnl ?? 0) > 0).length;
    return { label: floor === 0 ? "under 60" : `${floor}–${ceiling - 1}`, n: baskets.length, wins };
  });
  const sample = returns.some((row) => row.sample);
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Fleet performance</h1>
      <p className="mt-2 text-xs text-[var(--text-muted)]">
        Internal only. Not for marketing, and not an average user profit. Past results do not guarantee future results.
        {sample ? " Sample data." : ""}
      </p>
      {values.length < 20 ? <p className="mt-3 text-sm">Small sample: {values.length} accounts. These numbers can change a lot.</p> : null}
      <ul className="mt-4 text-sm">
        <li>Accounts with a return: {values.length}</li>
        <li>Median return: {percent(percentile(values, 0.5))}</li>
        <li>10th / 90th percentile: {percent(percentile(values, 0.1))} / {percent(percentile(values, 0.9))}</li>
        <li>Share profitable: {values.length === 0 ? "—" : percent(profitable / values.length)}</li>
      </ul>
      <h2 className="mt-6 font-semibold">Score calibration</h2>
      <ul className="mt-2 text-sm">
        {bands.map((band) => (
          <li key={band.label}>
            {band.label}: {band.n} baskets, wins {band.n === 0 ? "—" : percent(band.wins / band.n)}
            {band.n > 0 ? ` (interval ${percent(wilson(band.wins, band.n).low)}–${percent(wilson(band.wins, band.n).high)})` : ""}
          </li>
        ))}
      </ul>
      <h2 className="mt-6 font-semibold">Worst drawdowns</h2>
      <ul className="mt-2 text-sm">
        {[...returns].sort((a, b) => b.drawdown - a.drawdown).slice(0, 20).map((row) => (
          <li key={row.id}>{row.email} · {row.login} · drawdown {(row.drawdown * 100).toFixed(2)}%</li>
        ))}
      </ul>
    </main>
  );
}

function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const index = Math.min(values.length - 1, Math.max(0, Math.ceil(p * values.length) - 1));
  return values[index] ?? null;
}

function percent(value: number | null): string {
  if (value === null || Number.isNaN(value)) return "—";
  return `${(value * 100).toFixed(1)}%`;
}

function wilson(wins: number, n: number) {
  const z = 1.96;
  const p = wins / n;
  const denom = 1 + (z * z) / n;
  const centre = p + (z * z) / (2 * n);
  const margin = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n);
  return { low: (centre - margin) / denom, high: (centre + margin) / denom };
}
