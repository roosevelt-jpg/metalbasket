import { auth } from "@/auth";
import { closeTicket, postTicketMessage } from "@/server/support-actions";
import { loadTicket } from "@metalbasket/db";
import { notFound, redirect } from "next/navigation";

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { id } = await params;
  const ticket = await loadTicket({ userId: session.user.id, role: session.user.role }, id);
  if (!ticket || ticket.userId !== session.user.id) notFound();
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">{ticket.subject}</h1>
      <p className="mt-1 text-sm">{ticket.status} · {ticket.category}</p>
      <ul className="mt-4 space-y-3 text-sm">
        {ticket.messages.map((message) => (
          <li key={message.id} className="rounded-[10px] border border-[var(--border)] p-3">
            <p className="text-xs text-[var(--text-muted)]">{message.author.email} · {message.createdAt.toISOString()}</p>
            <p className="mt-1 whitespace-pre-wrap">{message.body}</p>
          </li>
        ))}
      </ul>
      {ticket.status === "RESOLVED" ? null : (
        <form action={postTicketMessage} className="mt-4 space-y-2 text-sm">
          <input type="hidden" name="ticketId" value={ticket.id} />
          <textarea name="body" required placeholder="Reply. Do not paste a password." className="min-h-24 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
          <button className="min-h-11 rounded-md bg-[var(--primary)] px-4 text-[var(--on-primary)]" type="submit">Send</button>
        </form>
      )}
      <form action={closeTicket} className="mt-3">
        <input type="hidden" name="ticketId" value={ticket.id} />
        <button className="text-sm underline" type="submit">Mark resolved</button>
      </form>
    </main>
  );
}
