import { prisma } from "@metalbasket/db";
import Link from "next/link";

export default async function AdminSupportPage() {
  const tickets = await prisma.supportTicket.findMany({
    orderBy: { updatedAt: "desc" },
    take: 50,
    include: { user: { select: { email: true } } },
  });
  const open = tickets.filter((ticket) => ticket.status === "OPEN");
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Support inbox</h1>
      {open.length === 0 ? <p className="mt-3 text-sm">No open tickets.</p> : null}
      <ul className="mt-4 space-y-2 text-sm">
        {tickets.map((ticket) => (
          <li key={ticket.id}>
            <Link href={`/admin/support/${ticket.id}`}>{ticket.subject}</Link>
            <span className="text-[var(--text-muted)]"> · {ticket.user.email} · {ticket.category} · {ticket.status}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
