import { pauseFleetAccount } from "@/server/admin-actions";
import { prisma } from "@metalbasket/db";
import { linkState } from "@metalbasket/shared";
import Link from "next/link";

export default async function FleetPage() {
  const accounts = await prisma.tradingAccount.findMany({
    where: { device: { isNot: null } },
    include: {
      user: { select: { email: true } },
      accountStatus: true,
      device: true,
      hostedInstance: { include: { host: true } },
    },
  });
  const rows = accounts
    .map((account) => ({ account, link: linkState(account.accountStatus?.lastSeenAt ?? account.device?.lastSeenAt ?? null) }))
    .sort((a, b) => rank(a.account.accountStatus?.guardState, a.link) - rank(b.account.accountStatus?.guardState, b.link));
  const sample = rows.some((row) => row.account.accountStatus?.sampleData);
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Fleet</h1>
      <p className="mt-2 text-xs text-[var(--text-muted)]">Plan column included. HOSTED_PLAN_ENABLED stays false — hosted rows stay empty until legal sign-off.</p>
      {sample ? <p className="mt-1 text-xs text-[var(--text-muted)]">Sample data.</p> : null}
      <ul className="mt-4 space-y-3 text-sm">
        {rows.map(({ account, link }) => (
          <li key={account.id} className="rounded-[10px] border border-[var(--border)] p-3">
            <p>
              {account.user.email} · {account.mt5Login} · {account.accountType} ·{" "}
              {account.plan === "HOSTED" ? "Hosted" : "Self-install"}
              {account.hostedInstance
                ? ` · ${account.hostedInstance.host?.name ?? "unassigned"} · ${account.hostedInstance.status}`
                : ""}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {link} · {account.accountStatus?.guardState ?? "—"} · gold {account.accountStatus?.goldState ?? "—"} · silver {account.accountStatus?.silverState ?? "—"} · EA {account.device?.eaVersion ?? "—"}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Link href={`/admin/accounts/${account.id}`}>Open account</Link>
              <form action={pauseFleetAccount} className="flex gap-2">
                <input type="hidden" name="accountId" value={account.id} />
                <input name="reason" required placeholder="Pause reason" className="min-h-11 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3" />
                <button className="min-h-11 rounded-md border border-[var(--border)] px-3" type="submit">Pause new entries</button>
              </form>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}

function rank(guard: string | null | undefined, link: string) {
  if (guard === "HALTED" || guard === "RECOVERY") return 0;
  if (link === "OFFLINE") return 1;
  if (link === "STALE") return 2;
  return 3;
}
