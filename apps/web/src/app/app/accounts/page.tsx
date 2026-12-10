import { auth } from "@/auth";
import { loadDashboard } from "@metalbasket/db";
import { LinkHealth } from "@metalbasket/ui";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function AccountsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const accounts = await loadDashboard({ userId: session.user.id, role: session.user.role });
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Accounts</h1>
      <ul className="mt-4 space-y-3">
        {accounts.map((account) => (
          <li key={account.id} className="rounded-[10px] border border-[var(--border)] p-4 text-sm">
            <Link href={`/app/accounts/${account.id}`} className="font-medium text-[var(--text)]">{account.login}</Link>
            <p className="mt-1 text-[var(--text-muted)]">{account.server} · {account.accountType}</p>
            {account.sampleData ? <p className="mt-1 text-xs">Sample data</p> : null}
            <LinkHealth lastSeenAt={account.lastSeenAt} />
          </li>
        ))}
      </ul>
    </main>
  );
}
