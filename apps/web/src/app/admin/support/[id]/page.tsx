import { auth } from "@/auth";
import { closeTicket, postTicketMessage } from "@/server/support-actions";
import { loadTicket } from "@metalbasket/db";
import { notFound, redirect } from "next/navigation";

export default async function AdminTicketPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id || (session.user.role !== "ADMIN" && session.user.role !== "SUPPORT")) redirect("/login");
  const { id } = await params;
  const ticket = await loadTicket({ userId: session.user.id, role: session.user.role }, id);
  if (!ticket) notFound();
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">{ticket.subject}</h1>
      <p className="mt-1 text-sm">{ticket.status}</p>
      <ul className="mt-4 space-y-3 text-sm">
        {ticket.messages.map((message) => (
          <li key={message.id} className="rounded-[10px] border border-[var(--border)] p-3">
            <p className="text-xs text-[var(--text-muted)]">{message.author.email} · {message.internal ? "Internal note" : "Visible to the user"}</p>
            <p className="mt-1 whitespace-pre-wrap">{message.body}</p>
          </li>
        ))}
      </ul>
      <form action={postTicketMessage} className="mt-4 space-y-2 text-sm">
        <input type="hidden" name="ticketId" value={ticket.id} />
        <textarea name="body" required className="min-h-24 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
        <label><input name="internal" type="checkbox" /> Internal note, hidden from the user</label>
        <button className="min-h-11 rounded-md bg-[var(--primary)] px-4 text-[var(--on-primary)]" type="submit">Reply</button>
      </form>
      <form action={closeTicket} className="mt-3">
        <input type="hidden" name="ticketId" value={ticket.id} />
        <button className="text-sm underline" type="submit">Mark resolved</button>
      </form>
    </main>
  );
}
