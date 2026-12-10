import { auth } from "@/auth";
import { loadHostedStatus, prisma } from "@metalbasket/db";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function BillingPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const accounts = await prisma.tradingAccount.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "asc" },
  });
  const rows = await Promise.all(
    accounts.map(async (account) => ({
      account,
      hosted: await loadHostedStatus(account.id),
    })),
  );
  const fee = await prisma.appSetting.findUnique({ where: { key: "HOSTED_FEE_USD" } });
  const feeUsd = typeof fee?.value === "number" ? fee.value : 50;

  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Billing</h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">
        Access fees (Stripe payment link or USDT) and hosting subscriptions. Admin sets the Stripe link and USDT wallet
        under Admin → Settings. Hosted fee default ${feeUsd}/mo. HOSTED_PLAN_ENABLED stays false.
      </p>
      <p className="mt-2 text-sm">
        <Link href="/onboarding?path=paid">Open access checkout</Link>
      </p>
      <ul className="mt-6 space-y-3">
        {rows.map(({ account, hosted }) => (
          <li key={account.id} className="rounded-[10px] border border-[var(--border)] p-4 text-sm">
            <p className="font-medium">
              {account.mt5Login} · {account.plan}
            </p>
            {hosted.subscription ? (
              <>
                <p className="mt-1">
                  Hosting {hosted.subscription.status} · ${hosted.subscription.priceUsd}/mo · {hosted.subscription.method}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Next period end {hosted.subscription.currentPeriodEnd.slice(0, 10)}
                  {hosted.subscription.graceEndsAt ? ` · grace ${hosted.subscription.graceEndsAt.slice(0, 10)}` : ""}
                </p>
                {hosted.subscription.invoices.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-xs">
                    {hosted.subscription.invoices.map((invoice) => (
                      <li key={invoice.id}>
                        Invoice {invoice.status} · ${invoice.amountUsd} · due {invoice.dueAt.slice(0, 10)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-[var(--text-muted)]">No hosting invoices yet.</p>
                )}
              </>
            ) : (
              <p className="mt-1 text-[var(--text-muted)]">No hosting subscription.</p>
            )}
            <p className="mt-2">
              <Link href={`/app/accounts/${account.id}/hosted`}>Hosted connect</Link>
            </p>
          </li>
        ))}
      </ul>
    </main>
  );
}
