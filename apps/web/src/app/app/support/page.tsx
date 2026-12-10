import { auth } from "@/auth";
import { FAQ } from "@/content/faq";
import { createTicket } from "@/server/support-actions";
import { prisma } from "@metalbasket/db";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function SupportListPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { q = "" } = await searchParams;
  const query = q.trim().toLowerCase();
  const matches = FAQ.flatMap((group) => group.items).filter((item) =>
    query ? `${item.question} ${item.answer}`.toLowerCase().includes(query) : false,
  );
  const [tickets, accounts] = await Promise.all([
    prisma.supportTicket.findMany({ where: { userId: session.user.id }, orderBy: { updatedAt: "desc" } }),
    prisma.tradingAccount.findMany({ where: { userId: session.user.id }, select: { id: true, mt5Login: true } }),
  ]);
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Support</h1>
      <form className="mt-3" action="/app/support">
        <label className="block max-w-md text-sm">Search FAQ
          <input name="q" defaultValue={q} className="mt-1 min-h-11 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3" />
        </label>
      </form>
      {query ? (
        <ul className="mt-3 space-y-2 text-sm">
          {matches.length === 0 ? <li>No FAQ matches. You can still open a ticket.</li> : matches.map((item) => <li key={item.question}><strong>{item.question}</strong> {item.answer}</li>)}
        </ul>
      ) : null}
      <h2 className="mt-6 font-semibold">New ticket</h2>
      <p className="mt-1 text-sm">Do not paste a password, an investor password, or a broker portal password.</p>
      <form action={createTicket} className="mt-3 max-w-xl space-y-3 text-sm">
        <label className="block">Category
          <select name="category" className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3">
            {["Setup", "Verification", "EA behaviour", "Account", "Other"].map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="block">Account
          <select name="tradingAccountId" className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3">
            <option value="">None</option>
            {accounts.map((account) => <option key={account.id} value={account.id}>{account.mt5Login}</option>)}
          </select>
        </label>
        <label className="block">Subject
          <input name="subject" required className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
        </label>
        <label className="block">What happened?
          <textarea name="body" required className="mt-1 min-h-28 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
        </label>
        <label><input name="attachDiagnostics" type="checkbox" defaultChecked /> Attach diagnostics</label>
        <button className="min-h-11 rounded-md bg-[var(--primary)] px-4 text-[var(--on-primary)]" type="submit">Open ticket</button>
      </form>
      <h2 className="mt-8 font-semibold">Your tickets</h2>
      {tickets.length === 0 ? <p className="mt-2 text-sm">No tickets yet. <Link href="/faq">Read the FAQ</Link></p> : null}
      <ul className="mt-3 space-y-2 text-sm">
        {tickets.map((ticket) => (
          <li key={ticket.id}><Link href={`/app/support/${ticket.id}`}>{ticket.subject}</Link> · {ticket.status}</li>
        ))}
      </ul>
    </main>
  );
}
