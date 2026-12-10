import { auth } from "@/auth";
import { loadDashboard } from "@metalbasket/db";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function PositionsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const accounts = await loadDashboard({ userId: session.user.id, role: session.user.role });
  const rows = accounts.flatMap((account) => account.positions.map((position) => ({ ...position, login: account.login, stale: account.link !== "ONLINE" })));
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Positions</h1>
      <p className="mt-2 text-xs text-[var(--text-muted)]">Read only. There is no button to close a position from here.</p>
      {rows.length === 0 ? (
        <p className="mt-6 text-sm">No open positions. The bot opens a basket when it sees a fresh signal. <Link href="/app/setup/guide">Setup</Link></p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((row) => (
            <li key={`${row.login}-${row.id}`} className={`rounded-[10px] border border-[var(--border)] p-4 text-sm ${row.stale ? "opacity-60" : ""}`}>
              {row.sampleData ? <p className="text-xs text-[var(--text-muted)]">Sample data</p> : null}
              <p>{row.symbol} {row.direction} {row.volume}</p>
              <p>Open {row.openPrice} · stop {row.sl} · P&L {row.profit}</p>
              <p className="text-[var(--text-muted)]">Basket {row.basketCycleId} · {row.login}</p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
