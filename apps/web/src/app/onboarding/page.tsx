import { auth } from "@/auth";
import { OnboardingFlow } from "@/components/onboarding/flow";
import { loadCheckoutConfig, prisma } from "@metalbasket/db";
import { onboardingStep, type AccessChoice } from "@metalbasket/shared";
import { redirect } from "next/navigation";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ path?: string; activated?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const query = await searchParams;
  const choice: AccessChoice | null = query.path === "paid" ? "PAID" : query.path === "referral" ? "REFERRAL" : null;
  const [account, referral, payment, checkout] = await Promise.all([
    prisma.tradingAccount.findFirst({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.referralConfig.findFirst({ where: { active: true }, orderBy: { createdAt: "desc" } }),
    prisma.payment.findFirst({
      where: { userId: session.user.id, status: "CONFIRMED" },
    }),
    loadCheckoutConfig(),
  ]);

  // Confirmed payment → send them to the account dashboard to pair the EA.
  if (query.activated === "1" && account && payment) {
    redirect(`/app/accounts/${account.id}?activated=1`);
  }

  const step = onboardingStep({
    account: account
      ? { accessPath: account.accessPath, referralStatus: account.referralStatus, paid: Boolean(payment) }
      : null,
    choice,
  });

  if (payment && account?.accessPath === "PAID" && step.id === "install" && query.activated !== "0") {
    // Soft prefer account page once paid; keep onboarding install reachable via ?activated=0
  }

  return (
    <OnboardingFlow
      key={`${step.id}:${choice ?? "none"}`}
      stepId={step.id}
      title={step.title}
      labels={step.labels}
      index={step.index}
      referralUrl={referral?.referralUrl ?? "https://puvip.co/la-partners/xr5YhE1s"}
      disclosure={referral?.disclosureText ?? "We receive a rebate from PU Prime based on your trading volume."}
      instructions={referral?.instructionsMarkdown ?? "Open the referral link, then come back and submit the MT5 login."}
      priceUsd={checkout.priceUsd}
      wallet={checkout.usdtWalletAddress}
      network={checkout.usdtNetwork}
      stripeLinkConfigured={Boolean(checkout.stripePaymentLink && !checkout.stripePaymentLink.includes("dummy"))}
      sampleCheckout={checkout.sampleData}
      choice={choice}
      activated={Boolean(payment)}
      account={
        account
          ? {
              login: account.mt5Login,
              server: account.mt5Server,
              accountType: account.accountType,
              accessPath: account.accessPath,
              rejectionReason: account.rejectionReason,
            }
          : null
      }
    />
  );
}
