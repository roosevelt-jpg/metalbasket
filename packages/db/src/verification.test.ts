import { onboardingStep } from "@metalbasket/shared";
import { createHmac } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "./index.js";
import {
  USDT_TRC20_CONTRACT,
  applyCheckoutCompleted,
  decideVerification,
  importIbCsv,
  reviewUsdtTransfer,
  verifyStripeSignature,
} from "./verification.js";

const stamp = Date.now().toString().slice(-8);

describe("verification and payments", () => {
  const createdUserIds: string[] = [];

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.payment.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.tradingAccount.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.auditLog.deleteMany({ where: { actorId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.ibClientImport.deleteMany({ where: { fileName: { startsWith: `fixture-${stamp}` } } });
    await prisma.stripeEvent.deleteMany({ where: { eventId: { startsWith: `evt_${stamp}` } } });
    await prisma.$disconnect();
  });

  it("matches a fixture CSV and approval unlocks install", async () => {
    const admin = await prisma.user.findUniqueOrThrow({ where: { email: "admin@metalbasket.example" } });
    const user = await prisma.user.create({
      data: { email: `verify-${stamp}@metalbasket.example`, role: "USER", country: "AE", status: "ONBOARDING" },
    });
    createdUserIds.push(user.id);
    const account = await prisma.tradingAccount.create({
      data: {
        userId: user.id,
        broker: "PU_PRIME",
        brokerName: "PU Prime",
        mt5Login: `8${stamp}`.slice(0, 8),
        mt5Server: "PUPrime-Demo",
        accountType: "DEMO",
        currency: "USD",
        accessPath: "REFERRAL",
        referralStatus: "PENDING",
      },
    });
    const csv = `login,server\n${account.mt5Login},PUPrime-Demo\n`;
    const imported = await importIbCsv({
      actorId: admin.id,
      fileName: `fixture-${stamp}.csv`,
      csv,
      loginColumn: "login",
      serverColumn: "server",
    });
    expect(imported.matchedCount).toBe(1);
    const approved = await decideVerification({
      accountId: account.id,
      actorId: admin.id,
      actorRole: "ADMIN",
      decision: "approve",
    });
    const step = onboardingStep({
      account: { accessPath: approved.accessPath, referralStatus: approved.referralStatus, paid: false },
      choice: null,
    });
    expect(step.id).toBe("install");
    expect(step.index).toBe(3);
  });

  it("confirms a Stripe checkout once", async () => {
    const user = await prisma.user.create({
      data: { email: `stripe-${stamp}@metalbasket.example`, role: "USER", country: "AE" },
    });
    createdUserIds.push(user.id);
    const account = await prisma.tradingAccount.create({
      data: {
        userId: user.id,
        broker: "OTHER",
        brokerName: "Other",
        mt5Login: `7${stamp}`.slice(0, 8),
        mt5Server: "Other-Demo",
        accountType: "DEMO",
        currency: "USD",
        accessPath: "PAID",
        referralStatus: "NOT_SUBMITTED",
      },
    });
    const event = {
      id: `evt_${stamp}_checkout`,
      accountId: account.id,
      paymentIntentId: `pi_${stamp}`,
      checkoutSessionId: `cs_${stamp}`,
      amountUsd: 50,
    };
    const first = await applyCheckoutCompleted(event);
    const second = await applyCheckoutCompleted(event);
    expect(first.alreadyProcessed).toBe(false);
    expect(second.alreadyProcessed).toBe(true);
    const payments = await prisma.payment.findMany({ where: { tradingAccountId: account.id, status: "CONFIRMED" } });
    expect(payments).toHaveLength(1);
    const unlocked = await prisma.tradingAccount.findUniqueOrThrow({ where: { id: account.id } });
    expect(unlocked.referralStatus).toBe("VERIFIED");
    const step = onboardingStep({
      account: { accessPath: "PAID", referralStatus: "VERIFIED", paid: true },
      choice: null,
    });
    expect(step.id).toBe("install");
  });

  it("confirms a fixture USDT transfer once and ignores a replay", async () => {
    const user = await prisma.user.create({
      data: { email: `usdt-${stamp}@metalbasket.example`, role: "USER", country: "AE" },
    });
    createdUserIds.push(user.id);
    const account = await prisma.tradingAccount.create({
      data: {
        userId: user.id,
        broker: "OTHER",
        brokerName: "Other",
        mt5Login: `6${stamp}`.slice(0, 8),
        mt5Server: "Other-Demo",
        accountType: "DEMO",
        currency: "USD",
        accessPath: "PAID",
        referralStatus: "NOT_SUBMITTED",
      },
    });
    const wallet = await prisma.appSetting.findUniqueOrThrow({ where: { key: "USDT_WALLET_ADDRESS" } });
    const txHash = `${stamp}`.padEnd(64, "a").slice(0, 64);
    const payment = await prisma.payment.create({
      data: {
        userId: user.id,
        tradingAccountId: account.id,
        method: "USDT",
        amount: 50,
        currency: "USD",
        status: "PENDING",
        network: "TRC20",
        txHash,
      },
    });
    const transfer = {
      txHash,
      to: String(wallet.value),
      amount: 50,
      tokenContract: USDT_TRC20_CONTRACT,
      confirmations: 20,
      blockTime: new Date(payment.createdAt.getTime() + 1000),
    };
    const first = await reviewUsdtTransfer(txHash, transfer);
    const second = await reviewUsdtTransfer(txHash, transfer);
    expect(first.status).toBe("CONFIRMED");
    expect(second.alreadyProcessed).toBe(true);
    const confirmed = await prisma.payment.count({ where: { tradingAccountId: account.id, status: "CONFIRMED" } });
    expect(confirmed).toBe(1);
  });

  it("rejects a bad Stripe signature", () => {
    const payload = "{}";
    const secret = "whsec_test_not_a_live_secret";
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
    expect(verifyStripeSignature(payload, `t=${timestamp},v1=${signature}`, secret)).toBe(true);
    expect(verifyStripeSignature(payload, `t=${timestamp},v1=${"0".repeat(64)}`, secret)).toBe(false);
  });
});
