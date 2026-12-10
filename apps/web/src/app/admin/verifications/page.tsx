import { auth } from "@/auth";
import { prisma } from "@metalbasket/db";
import { redirect } from "next/navigation";
import { approveAccount } from "@/server/admin-actions";

export default async function VerificationsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const pending = await prisma.tradingAccount.findMany({
    where: { referralStatus: "PENDING" },
    orderBy: { createdAt: "asc" },
    include: { user: { select: { email: true } } },
  });
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Verifications</h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">Pending referral accounts. Approving one unlocks the install step.</p>
      {pending.length === 0 ? <p className="mt-8 text-sm">Nothing waiting.</p> : null}
      <ul className="mt-6 space-y-4">
        {pending.map((account) => (
          <li key={account.id} className="rounded-[10px] border border-[var(--border)] p-4 text-sm">
            <p>{account.user.email}</p>
            <p className="mt-1">Login {account.mt5Login} · {account.mt5Server}</p>
            <form action={approveAccount} className="mt-3 flex flex-wrap items-center gap-2">
              <input type="hidden" name="accountId" value={account.id} />
              <button name="decision" value="approve" className="min-h-11 rounded-md bg-[var(--primary)] px-3 text-[var(--on-primary)]" type="submit">
                Approve
              </button>
              <input name="reason" placeholder="Rejection reason" className="min-h-11 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3" />
              <button name="decision" value="reject" className="min-h-11 rounded-md border border-[var(--border)] px-3" type="submit">
                Reject
              </button>
            </form>
          </li>
        ))}
      </ul>
    </main>
  );
}
