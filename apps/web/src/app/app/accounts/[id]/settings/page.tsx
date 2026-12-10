import { auth } from "@/auth";
import { saveRiskSettings } from "@/server/control-actions";
import { prisma } from "@metalbasket/db";
import { getTradingAccount } from "@metalbasket/db/access";
import { settingsLabel } from "@metalbasket/shared";
import { notFound, redirect } from "next/navigation";

type MetalSettings = {
  MaxBasketRiskPct?: number;
  MaxPositions?: number;
  MinSignalScore?: number;
};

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
  const doc = (latest?.json ?? {}) as {
    XAU?: MetalSettings;
    XAG?: MetalSettings;
    account?: { AccountDailyLossLimitPct?: number };
  };
  const label = latest ? settingsLabel(latest.version, latest.appliedAt?.toISOString() ?? null) : "No settings yet";
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Risk settings</h1>
      <p className="mt-2 text-sm">{label}</p>
      <p className="mt-1 text-xs text-[var(--text-muted)]">
        Values are clamped to admin risk bounds and EA hard limits (MaxPositions ≤ 5). Adds only in profit up to MaxPositions.
      </p>
      <form action={saveRiskSettings} className="mt-4 max-w-md space-y-3 text-sm">
        <input type="hidden" name="accountId" value={id} />
        <fieldset className="space-y-3 rounded-md border border-[var(--border)] p-3">
          <legend className="px-1 font-medium">Gold</legend>
          <label className="block">Max basket risk %
            <input name="goldMaxBasketRiskPct" type="number" step="0.01" min="0.1" max="1" defaultValue={doc.XAU?.MaxBasketRiskPct ?? 0.25} className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
          </label>
          <label className="block">Max positions
            <input name="goldMaxPositions" type="number" step="1" min="1" max="5" defaultValue={doc.XAU?.MaxPositions ?? 2} className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
          </label>
          <label className="block">Min signal score
            <input name="goldMinSignalScore" type="number" step="1" min="0" max="100" defaultValue={doc.XAU?.MinSignalScore ?? 65} className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
          </label>
        </fieldset>
        <fieldset className="space-y-3 rounded-md border border-[var(--border)] p-3">
          <legend className="px-1 font-medium">Silver</legend>
          <label className="block">Max basket risk %
            <input name="silverMaxBasketRiskPct" type="number" step="0.01" min="0.1" max="1" defaultValue={doc.XAG?.MaxBasketRiskPct ?? 0.2} className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
          </label>
          <label className="block">Max positions
            <input name="silverMaxPositions" type="number" step="1" min="1" max="4" defaultValue={doc.XAG?.MaxPositions ?? 2} className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
          </label>
          <label className="block">Min signal score
            <input name="silverMinSignalScore" type="number" step="1" min="0" max="100" defaultValue={doc.XAG?.MinSignalScore ?? 70} className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
          </label>
        </fieldset>
        <label className="block">Account daily loss %
          <input name="dailyLossPct" type="number" step="0.01" defaultValue={doc.account?.AccountDailyLossLimitPct ?? 1.5} className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
        </label>
        <button className="min-h-11 rounded-md bg-[var(--primary)] px-4 text-[var(--on-primary)]" type="submit">Save</button>
      </form>
    </main>
  );
}
