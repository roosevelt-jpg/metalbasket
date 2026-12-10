import { prisma } from "@metalbasket/db";
import { linkState } from "@metalbasket/shared";
import Link from "next/link";

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const query = q.trim();
  const users = await prisma.user.findMany({
    where: query
      ? {
          OR: [
            { email: { contains: query, mode: "insensitive" } },
            { name: { contains: query, mode: "insensitive" } },
            { tradingAccounts: { some: { mt5Login: { contains: query } } } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      tradingAccounts: { include: { accountStatus: true } },
    },
  });
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Users</h1>
      <form className="mt-3" action="/admin/users">
        <input name="q" defaultValue={query} placeholder="Email, name, or MT5 login" className="min-h-11 w-full max-w-md rounded-md border border-[var(--border)] bg-[var(--bg)] px-3" />
      </form>
      <ul className="mt-4 space-y-2 text-sm">
        {users.map((user) => {
          const worst = user.tradingAccounts
            .map((account) => linkState(account.accountStatus?.lastSeenAt ?? null))
            .sort((a, b) => rank(a) - rank(b))[0];
          return (
            <li key={user.id} className="rounded-[10px] border border-[var(--border)] p-3">
              <Link href={`/admin/users/${user.id}`}>{user.email}</Link>
              <p className="text-xs text-[var(--text-muted)]">
                {user.country ?? "—"} · {user.status} · {user.tradingAccounts.length} accounts · {worst ?? "no terminal"}
              </p>
            </li>
          );
        })}
      </ul>
    </main>
  );
}

function rank(link: string) {
  if (link === "OFFLINE") return 0;
  if (link === "STALE") return 1;
  return 2;
}
