import { suspendAccountUser } from "@/server/admin-actions";
import { prisma } from "@metalbasket/db";
import Link from "next/link";
import { notFound } from "next/navigation";

export default async function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      tradingAccounts: { include: { accountStatus: true } },
      consents: { orderBy: { acceptedAt: "desc" }, take: 12 },
    },
  });
  if (!user) notFound();
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">{user.email}</h1>
      <p className="mt-1 text-sm">{user.role} · {user.status}</p>
      <ul className="mt-4 space-y-2 text-sm">
        {user.tradingAccounts.map((account) => (
          <li key={account.id}>
            <Link href={`/admin/accounts/${account.id}`}>
              {account.mt5Login} · {account.referralStatus} · {account.accountType}
            </Link>
          </li>
        ))}
      </ul>
      <h2 className="mt-6 font-semibold">Consents</h2>
      <ul className="mt-2 text-sm">
        {user.consents.map((consent) => (
          <li key={consent.id}>{consent.kind} · {consent.version}</li>
        ))}
      </ul>
      {user.status !== "SUSPENDED" ? (
        <form action={suspendAccountUser} className="mt-6 flex flex-wrap gap-2 text-sm">
          <input type="hidden" name="userId" value={user.id} />
          <input name="reason" required placeholder="Suspend reason" className="min-h-11 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3" />
          <button className="min-h-11 rounded-md border border-[var(--border)] px-3" type="submit">Suspend</button>
        </form>
      ) : (
        <p className="mt-6 text-sm">Suspended. Paired devices are revoked, so new entries stop when the lease expires.</p>
      )}
    </main>
  );
}
