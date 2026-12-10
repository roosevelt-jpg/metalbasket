import { prisma } from "@metalbasket/db";

export default async function PaymentsPage() {
  const payments = await prisma.payment.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { tradingAccount: { select: { mt5Login: true, user: { select: { email: true } } } } },
  });
  const review = payments.filter((payment) => payment.status === "PENDING");
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Payments</h1>
      <p className="mt-2 text-xs text-[var(--text-muted)]">No live Stripe or chain lookup. Dummy keys stay unused.</p>
      {review.length === 0 ? <p className="mt-4 text-sm">Nothing to review.</p> : null}
      <ul className="mt-4 space-y-2 text-sm">
        {payments.map((payment) => (
          <li key={payment.id} className="rounded-[10px] border border-[var(--border)] p-3">
            {payment.tradingAccount.user.email} · {payment.tradingAccount.mt5Login} · {payment.method} · {payment.amount.toString()} {payment.currency} · {payment.status}
          </li>
        ))}
      </ul>
    </main>
  );
}
