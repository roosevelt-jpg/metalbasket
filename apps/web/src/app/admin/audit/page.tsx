import { prisma } from "@metalbasket/db";

export default async function AuditPage() {
  const rows = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 80,
    include: { actor: { select: { email: true, role: true } } },
  });
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Audit log</h1>
      <p className="mt-2 text-xs text-[var(--text-muted)]">Read only.</p>
      <ul className="mt-4 space-y-3 text-sm">
        {rows.map((row) => (
          <li key={row.id} className="rounded-[10px] border border-[var(--border)] p-3">
            <p>{row.createdAt.toISOString()} · {row.action} · {row.actor?.email ?? "system"} · {row.actorRole ?? row.actor?.role ?? "—"}</p>
            <p className="text-xs text-[var(--text-muted)]">{row.targetType} {row.targetId ?? ""}</p>
            <pre className="mt-2 overflow-x-auto text-xs">{JSON.stringify({ before: row.before, after: row.after })}</pre>
          </li>
        ))}
      </ul>
    </main>
  );
}
