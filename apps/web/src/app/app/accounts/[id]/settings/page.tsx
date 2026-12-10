import { auth } from "@/auth";
import { saveRiskSettings } from "@/server/control-actions";
import { prisma } from "@metalbasket/db";
import { getTradingAccount } from "@metalbasket/db/access";
import { settingsLabel } from "@metalbasket/shared";
import { notFound, redirect } from "next/navigation";

export default async function SettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { id } = await params;
  const account = await getTradingAccount({ userId: session.user.id, role: session.user.role }, id);
  if (!account) notFound();
  const latest = await prisma.settingsDocument.findFirst({
    where: { tradingAccountId: id },
    orderBy: { version: "desc" },
  });
  const doc = (latest?.json ?? {}) as { XAU?: { MaxBasketRiskPct?: number }; account?: { AccountDailyLossLimitPct?: number } };
  const label = latest ? settingsLabel(latest.version, latest.appliedAt?.toISOString() ?? null) : "No settings yet";
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Risk settings</h1>
      <p className="mt-2 text-sm">{label}</p>
      <p className="mt-1 text-xs text-[var(--text-muted)]">Gold MaxBasketRiskPct is limited by the admin range 0.10 to 0.50, and by the hard limit of 1.0.</p>
      <form action={saveRiskSettings} className="mt-4 max-w-md space-y-3 text-sm">
        <input type="hidden" name="accountId" value={id} />
        <label className="block">Gold max basket risk %
          <input name="maxBasketRiskPct" type="number" step="0.01" defaultValue={doc.XAU?.MaxBasketRiskPct ?? 0.25} className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
        </label>
        <label className="block">Account daily loss %
          <input name="dailyLossPct" type="number" step="0.01" defaultValue={doc.account?.AccountDailyLossLimitPct ?? 1.5} className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
        </label>
        <button className="min-h-11 rounded-md bg-[var(--primary)] px-4 text-[var(--on-primary)]" type="submit">Save</button>
      </form>
    </main>
  );
}
