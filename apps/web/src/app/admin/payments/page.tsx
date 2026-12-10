import { auth } from "@/auth";
import { confirmAccessPayment, extendHostingGrace, prisma } from "@metalbasket/db";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

async function extendGraceAction(formData: FormData) {
  "use server";
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "ADMIN") redirect("/login");
  const subscriptionId = String(formData.get("subscriptionId") ?? "");
  const reason = String(formData.get("reason") ?? "");
  await extendHostingGrace({
    subscriptionId,
    days: 7,
    actorId: session.user.id,
    actorRole: "ADMIN",
    reason: reason || "admin-extend",
  });
  revalidatePath("/admin/payments");
}

async function confirmPaymentAction(formData: FormData) {
  "use server";
  const session = await auth();
  if (!session?.user?.id || (session.user.role !== "ADMIN" && session.user.role !== "SUPPORT")) {
    redirect("/login");
  }
  const paymentId = String(formData.get("paymentId") ?? "");
  await confirmAccessPayment({
    paymentId,
    actorId: session.user.id,
    actorRole: session.user.role,
  });
  revalidatePath("/admin/payments");
}

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab = "access" } = await searchParams;
  const payments = await prisma.payment.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { tradingAccount: { select: { mt5Login: true, user: { select: { email: true } } } } },
  });
  const review = payments.filter((payment) => payment.status === "PENDING");
  const subscriptions = await prisma.hostingSubscription.findMany({
    orderBy: { currentPeriodEnd: "asc" },
    take: 100,
    include: {
      tradingAccount: { select: { mt5Login: true, user: { select: { email: true } } } },
    },
  });
  const mrr = subscriptions
    .filter((sub) => sub.status === "ACTIVE" || sub.status === "GRACE" || sub.status === "PAST_DUE")
    .reduce((sum, sub) => sum + Number(sub.priceUsd), 0);

  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Payments</h1>
      <p className="mt-2 text-xs text-[var(--text-muted)]">No live Stripe or chain lookup. Dummy keys stay unused.</p>
      <div className="mt-4 flex gap-3 text-sm">
        <a href="?tab=access" className={tab === "access" ? "font-medium" : "text-[var(--text-muted)]"}>
          Access
        </a>
        <a href="?tab=subscriptions" className={tab === "subscriptions" ? "font-medium" : "text-[var(--text-muted)]"}>
          Subscriptions
        </a>
      </div>
      {tab === "subscriptions" ? (
        <section className="mt-4">
          <p className="text-sm">Hosting MRR (scaffold): ${mrr.toFixed(2)} · {subscriptions.filter((s) => s.status === "GRACE").length} in grace</p>
          <ul className="mt-4 space-y-2 text-sm">
            {subscriptions.length === 0 ? <li>No hosting subscriptions.</li> : null}
            {subscriptions.map((sub) => (
              <li key={sub.id} className="rounded-[10px] border border-[var(--border)] p-3">
                <p>
                  {sub.tradingAccount.user.email} · {sub.tradingAccount.mt5Login} · {sub.method} · {sub.status} · $
                  {sub.priceUsd.toString()}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Period end {sub.currentPeriodEnd.toISOString().slice(0, 10)}
                  {sub.graceEndsAt ? ` · grace ${sub.graceEndsAt.toISOString().slice(0, 10)}` : ""}
                </p>
                {(sub.status === "GRACE" || sub.status === "PAST_DUE") && (
                  <form action={extendGraceAction} className="mt-2 flex flex-wrap gap-2">
                    <input type="hidden" name="subscriptionId" value={sub.id} />
                    <input
                      name="reason"
                      placeholder="Reason"
                      className="min-h-11 rounded-[10px] border border-[var(--border)] bg-transparent px-3 text-xs"
                    />
                    <button type="submit" className="min-h-11 rounded-[10px] border border-[var(--border)] px-3 text-xs">
                      Extend grace 7d
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="mt-4">
          {review.length === 0 ? <p className="text-sm">Nothing to review.</p> : null}
          <ul className="mt-4 space-y-2 text-sm">
            {payments.map((payment) => (
              <li key={payment.id} className="rounded-[10px] border border-[var(--border)] p-3">
                <p>
                  {payment.tradingAccount.user.email} · {payment.tradingAccount.mt5Login} · {payment.method} ·{" "}
                  {payment.amount.toString()} {payment.currency} · {payment.status}
                  {payment.network ? ` · ${payment.network}` : ""}
                  {payment.txHash ? ` · tx ${payment.txHash.slice(0, 10)}…` : ""}
                </p>
                {payment.status !== "CONFIRMED" ? (
                  <form action={confirmPaymentAction} className="mt-2">
                    <input type="hidden" name="paymentId" value={payment.id} />
                    <button type="submit" className="min-h-11 rounded-[10px] border border-[var(--border)] px-3 text-xs">
                      Confirm payment &amp; activate account
                    </button>
                  </form>
                ) : (
                  <p className="mt-1 text-xs text-[var(--text-muted)]">Activated — subscriber can pair the EA.</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
