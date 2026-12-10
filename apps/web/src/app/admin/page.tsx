import { auth } from "@/auth";
import { toggleKillSwitch } from "@/server/admin-actions";
import { prisma } from "@metalbasket/db";
import { linkState } from "@metalbasket/shared";
import { StatCard } from "@metalbasket/ui";
import { redirect } from "next/navigation";

export default async function AdminOverviewPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const now = new Date();
  const [users, verified, pending, paired, live, halted, statuses, audits, fleet, sample, hostingSubs] = await Promise.all([
    prisma.user.count(),
    prisma.tradingAccount.count({ where: { referralStatus: "VERIFIED" } }),
    prisma.tradingAccount.count({ where: { referralStatus: "PENDING" } }),
    prisma.device.count({ where: { status: "PAIRED" } }),
    prisma.tradingAccount.count({ where: { accountType: "LIVE" } }),
    prisma.accountStatus.count({ where: { guardState: { in: ["HALTED", "RECOVERY"] } } }),
    prisma.accountStatus.findMany({ select: { lastSeenAt: true, sampleData: true } }),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 10, include: { actor: { select: { email: true } } } }),
    prisma.fleetControl.findUnique({ where: { id: "singleton" }, include: { setBy: { select: { email: true } } } }),
    prisma.accountStatus.count({ where: { sampleData: true } }),
    prisma.hostingSubscription.findMany({ select: { status: true, priceUsd: true } }),
  ]);
  const hostingMrr = hostingSubs
    .filter((sub) => sub.status === "ACTIVE" || sub.status === "GRACE" || sub.status === "PAST_DUE")
    .reduce((sum, sub) => sum + Number(sub.priceUsd), 0);
  const hostingGrace = hostingSubs.filter((sub) => sub.status === "GRACE").length;
  const links = statuses.map((row) => linkState(row.lastSeenAt, now));
  const online = links.filter((link) => link === "ONLINE").length;
  const stale = links.filter((link) => link === "STALE").length;
  const offline = links.filter((link) => link === "OFFLINE").length;
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Admin overview</h1>
      {sample > 0 ? <p className="mt-2 text-xs text-[var(--text-muted)]">Sample data is included in these counts.</p> : null}
      <section className="mt-4 rounded-[10px] border border-[var(--border)] p-4">
        <h2 className="font-semibold">Kill switch</h2>
        <p className="mt-1 text-sm">{fleet?.killSwitchActive ? "Active" : "Off"}</p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          {fleet?.setBy?.email ? `Last changed by ${fleet.setBy.email} at ${fleet.setAt.toISOString()}` : "Not changed yet."}
        </p>
        {session.user.role === "ADMIN" ? (
          <form action={toggleKillSwitch} className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <input type="hidden" name="active" value={fleet?.killSwitchActive ? "false" : "true"} />
            <input name="reason" required placeholder="Reason" className="min-h-11 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3" />
            <button className="min-h-11 rounded-md bg-[var(--loss)] px-3 text-[var(--on-primary)]" type="submit">
              {fleet?.killSwitchActive ? "Release" : "Pause all bots"}
            </button>
          </form>
        ) : (
          <p className="mt-3 text-sm">Support can see the switch. Only an admin can change it.</p>
        )}
      </section>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Users" value={String(users)} />
        <StatCard label="Verified" value={String(verified)} />
        <StatCard label="Pending verification" value={String(pending)} />
        <StatCard label="Paired terminals" value={String(paired)} />
        <StatCard label="Online now" value={String(online)} />
        <StatCard label="Live accounts" value={String(live)} />
        <StatCard label="Halted or Recovery" value={String(halted)} />
        <StatCard label="Stale / Offline" value={`${stale} / ${offline}`} />
        <StatCard label="Hosting MRR (scaffold)" value={`$${hostingMrr.toFixed(0)}`} />
        <StatCard label="Hosting grace" value={String(hostingGrace)} />
      </div>
      <h2 className="mt-6 font-semibold">Recent audit</h2>
      <ul className="mt-2 space-y-2 text-sm">
        {audits.map((row) => (
          <li key={row.id}>
            {row.createdAt.toISOString()} · {row.action} · {row.actor?.email ?? "system"}
          </li>
        ))}
      </ul>
    </main>
  );
}
