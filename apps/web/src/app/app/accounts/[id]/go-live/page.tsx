import { auth } from "@/auth";
import { confirmLive } from "@/server/control-actions";
import { goLiveEligibility } from "@metalbasket/db";
import { getTradingAccount } from "@metalbasket/db/access";
import { notFound, redirect } from "next/navigation";

export default async function GoLivePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { id } = await params;
  const account = await getTradingAccount({ userId: session.user.id, role: session.user.role }, id);
  if (!account) notFound();
  const eligibility = await goLiveEligibility(id);
  return (
    <main className="mx-auto max-w-xl px-4 py-6">
      <h1 className="text-2xl font-semibold">Go live</h1>
      <p className="mt-2 text-xs text-[var(--text-muted)]">Hypothetical. Past or simulated results do not guarantee future results.</p>
      <ul className="mt-4 list-disc space-y-1 pl-5 text-sm">
        {eligibility.missing.length === 0 ? <li>Eligible</li> : eligibility.missing.map((item) => <li key={item}>{item}</li>)}
      </ul>
      {eligibility.eligibleOn ? <p className="mt-3 text-sm">Eligibility date {eligibility.eligibleOn.slice(0, 10)}</p> : null}
      <p className="mt-4 text-sm leading-7">Trading leveraged products such as gold and silver CFDs can lose all of your deposited funds. This software does not provide investment advice, and no result is guaranteed.</p>
      <form action={confirmLive} className="mt-4 space-y-3 text-sm">
        <input type="hidden" name="accountId" value={id} />
        <label className="block">Type: I understand I can lose money
          <input name="phrase" className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
        </label>
        <button className="min-h-11 rounded-md bg-[var(--primary)] px-4 text-[var(--on-primary)]" type="submit" disabled={!eligibility.ok}>
          Confirm
        </button>
      </form>
      <p className="mt-4 text-sm">After this gate you still turn on live trading inside MT5. This page does not place a trade.</p>
    </main>
  );
}
