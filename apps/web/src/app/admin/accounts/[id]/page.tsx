import { revokePairedDevice, updateRiskBound } from "@/server/admin-actions";
import { loadOneAccount, prisma } from "@metalbasket/db";
import { auth } from "@/auth";
import { notFound, redirect } from "next/navigation";

export default async function AdminAccountPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id || (session.user.role !== "ADMIN" && session.user.role !== "SUPPORT")) redirect("/login");
  const { id } = await params;
  const account = await loadOneAccount({ userId: session.user.id, role: session.user.role }, id);
  if (!account) notFound();
  const [settings, commands, device] = await Promise.all([
    prisma.settingsDocument.findMany({ where: { tradingAccountId: id }, orderBy: { version: "desc" }, take: 8 }),
    prisma.controlCommand.findMany({ where: { tradingAccountId: id }, orderBy: { createdAt: "desc" }, take: 8 }),
    prisma.device.findUnique({ where: { tradingAccountId: id } }),
  ]);
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Account {account.login}</h1>
      {account.sampleData ? <p className="mt-2 text-xs text-[var(--text-muted)]">Sample data. Read only. There is no close-trade action.</p> : null}
      <p className="mt-2 text-sm">{account.link} · {account.guardState ?? "—"} · equity {account.equity ?? "—"}</p>
      <h2 className="mt-6 font-semibold">Settings versions</h2>
      <ul className="mt-2 text-sm">
        {settings.map((row) => (
          <li key={row.id}>Version {row.version}{row.appliedAt ? ` applied ${row.appliedAt.toISOString()}` : " saved, waiting for the terminal"}</li>
        ))}
      </ul>
      <h2 className="mt-6 font-semibold">Commands</h2>
      <ul className="mt-2 text-sm">
        {commands.length === 0 ? <li>No commands.</li> : commands.map((row) => <li key={row.id}>{row.type} · {row.status}</li>)}
      </ul>
      {session.user.role === "ADMIN" ? (
        <form action={updateRiskBound} className="mt-6 space-y-2 text-sm">
          <h2 className="font-semibold">Account risk override</h2>
          <input type="hidden" name="tradingAccountId" value={id} />
          <input type="hidden" name="param" value="MaxBasketRiskPct" />
          <input type="hidden" name="metal" value="XAU" />
          <label className="block">Min <input name="min" type="number" step="0.01" defaultValue="0.1" className="ml-2 min-h-11 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3" /></label>
          <label className="block">Max <input name="max" type="number" step="0.01" defaultValue="0.5" className="ml-2 min-h-11 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3" /></label>
          <label className="block">Default <input name="defaultValue" type="number" step="0.01" defaultValue="0.25" className="ml-2 min-h-11 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3" /></label>
          <label className="block"><input name="locked" type="checkbox" /> Locked</label>
          <input name="reason" required placeholder="Reason" className="min-h-11 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3" />
          <button className="min-h-11 rounded-md bg-[var(--primary)] px-3 text-[var(--on-primary)]" type="submit">Save override</button>
        </form>
      ) : null}
      {device && session.user.role === "ADMIN" ? (
        <form action={revokePairedDevice} className="mt-4">
          <input type="hidden" name="deviceId" value={device.id} />
          <button className="min-h-11 rounded-md border border-[var(--border)] px-3 text-sm" type="submit">Revoke device</button>
        </form>
      ) : null}
    </main>
  );
}
