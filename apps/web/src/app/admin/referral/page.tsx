import { updateReferral } from "@/server/admin-actions";
import { prisma } from "@metalbasket/db";

export default async function ReferralPage() {
  const rows = await prisma.referralConfig.findMany({ orderBy: { createdAt: "desc" }, take: 8 });
  const active = rows.find((row) => row.active) ?? rows[0];
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Referral settings</h1>
      <p className="mt-2 text-xs text-[var(--text-muted)]">Sample configuration. Saving writes an audit row and keeps older versions.</p>
      {active ? (
        <form action={updateReferral} className="mt-4 max-w-xl space-y-3 text-sm">
          <label className="block">Referral URL
            <input name="referralUrl" required defaultValue={active.referralUrl} className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
          </label>
          <label className="block">IB code
            <input name="ibCode" required defaultValue={active.ibCode} className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
          </label>
          <label className="block">Disclosure
            <textarea name="disclosureText" required defaultValue={active.disclosureText} className="mt-1 min-h-24 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
          </label>
          <label className="block">Instructions
            <textarea name="instructionsMarkdown" required defaultValue={active.instructionsMarkdown} className="mt-1 min-h-24 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
          </label>
          <button className="min-h-11 rounded-md bg-[var(--primary)] px-4 text-[var(--on-primary)]" type="submit">Save</button>
        </form>
      ) : null}
      <h2 className="mt-6 font-semibold">Previous versions</h2>
      <ul className="mt-2 text-sm">
        {rows.map((row) => (
          <li key={row.id}>{row.createdAt.toISOString()} · {row.ibCode} · {row.active ? "active" : "replaced"}</li>
        ))}
      </ul>
    </main>
  );
}
