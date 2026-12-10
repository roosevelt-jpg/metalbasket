import { afterAll, describe, expect, it } from "vitest";
import { activatePaidAccess, loadCheckoutConfig, prisma, stripeCheckoutRedirectUrl } from "./index.js";

describe("checkout config + activation", () => {
  afterAll(async () => {
    await prisma.payment.deleteMany({
      where: { tradingAccount: { user: { email: { startsWith: "checkout-cfg-" } } } },
    });
    await prisma.tradingAccount.deleteMany({
      where: { user: { email: { startsWith: "checkout-cfg-" } } },
    });
    await prisma.user.deleteMany({ where: { email: { startsWith: "checkout-cfg-" } } });
    await prisma.$disconnect();
  });

  it("loads admin checkout fields and builds a Stripe redirect", async () => {
    await prisma.appSetting.upsert({
      where: { key: "STRIPE_PAYMENT_LINK" },
      create: { key: "STRIPE_PAYMENT_LINK", value: "https://buy.stripe.com/test_live_link" },
      update: { value: "https://buy.stripe.com/test_live_link" },
    });
    await prisma.appSetting.upsert({
      where: { key: "USDT_NETWORK" },
      create: { key: "USDT_NETWORK", value: "TRC20" },
      update: { value: "TRC20" },
    });
    const config = await loadCheckoutConfig();
    expect(config.usdtNetwork).toBe("TRC20");
    expect(config.stripePaymentLink).toContain("buy.stripe.com");
    const url = stripeCheckoutRedirectUrl({
      paymentLink: config.stripePaymentLink,
      accountId: "acc_123",
      email: "buyer@metalbasket.example",
    });
    expect(url).toContain("client_reference_id=acc_123");
    expect(url).toContain("prefilled_email=buyer");
    expect(stripeCheckoutRedirectUrl({ paymentLink: "https://buy.stripe.com/test_dummy", accountId: "x" })).toBeNull();
  });

  it("activates the account after confirmed payment", async () => {
    const stamp = Date.now().toString().slice(-7);
    const user = await prisma.user.create({
      data: {
        email: `checkout-cfg-${stamp}@metalbasket.example`,
        role: "USER",
        status: "ONBOARDING",
        country: "AE",
      },
    });
    const account = await prisma.tradingAccount.create({
      data: {
        userId: user.id,
        broker: "OTHER",
        brokerName: "Other",
        mt5Login: `5${stamp}`,
        mt5Server: "Other-Demo",
        accountType: "DEMO",
        currency: "USD",
        accessPath: "PAID",
        referralStatus: "NOT_SUBMITTED",
      },
    });
    const payment = await prisma.payment.create({
      data: {
        userId: user.id,
        tradingAccountId: account.id,
        method: "USDT",
        amount: 50,
        currency: "USD",
        status: "CONFIRMED",
        network: "TRC20",
        txHash: `${stamp}`.padEnd(64, "b").slice(0, 64),
      },
    });
    const activated = await activatePaidAccess({ paymentId: payment.id });
    expect(activated.redirectTo).toBe(`/app/accounts/${account.id}?activated=1`);
    const afterAccount = await prisma.tradingAccount.findUniqueOrThrow({ where: { id: account.id } });
    const afterUser = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(afterAccount.referralStatus).toBe("VERIFIED");
    expect(afterUser.status).toBe("ACTIVE");
  });
});
