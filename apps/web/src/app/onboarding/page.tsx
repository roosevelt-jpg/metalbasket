import { auth } from "@/auth";
import { OnboardingFlow } from "@/components/onboarding/flow";
import { prisma } from "@metalbasket/db";
import { onboardingStep, type AccessChoice } from "@metalbasket/shared";
import { redirect } from "next/navigation";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ path?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const query = await searchParams;
  const choice: AccessChoice | null = query.path === "paid" ? "PAID" : query.path === "referral" ? "REFERRAL" : null;
  const [account, referral, priceRow, walletRow, payment] = await Promise.all([
    prisma.tradingAccount.findFirst({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.referralConfig.findFirst({ where: { active: true }, orderBy: { createdAt: "desc" } }),
    prisma.appSetting.findUnique({ where: { key: "PAID_PRICE_USD" } }),
    prisma.appSetting.findUnique({ where: { key: "USDT_WALLET_ADDRESS" } }),
    prisma.payment.findFirst({
      where: { userId: session.user.id, status: "CONFIRMED" },
    }),
  ]);
  const step = onboardingStep({
    account: account
      ? { accessPath: account.accessPath, referralStatus: account.referralStatus, paid: Boolean(payment) }
      : null,
    choice,
  });
  return (
    <OnboardingFlow
      stepId={step.id}
      title={step.title}
      labels={step.labels}
      index={step.index}
      referralUrl={referral?.referralUrl ?? "https://example.com/pu-prime-referral"}
      disclosure={referral?.disclosureText ?? "We receive a rebate from PU Prime based on your trading volume."}
      instructions={referral?.instructionsMarkdown ?? "Open the referral link, then come back and submit the MT5 login."}
      priceUsd={typeof priceRow?.value === "number" ? priceRow.value : 50}
      wallet={typeof walletRow?.value === "string" ? walletRow.value : "TSampleWalletAddressNotReal0000001"}
      choice={choice}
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
