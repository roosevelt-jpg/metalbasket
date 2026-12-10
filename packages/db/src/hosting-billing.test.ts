import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  alertInstanceDegraded,
  applyHostingSafeStop,
  confirmUsdtHostingInvoice,
  runHostingStripeClock,
  shredLapsedHostedCredentials,
} from "./hosting-billing.js";
import { ensureHostedInstance, storeHostedCredential } from "./hosted.js";
import { ensureHostingSubscription, issueUsdtHostingInvoice } from "./hosting.js";
import { prisma } from "./index.js";

const stamp = Date.now().toString().slice(-8);

describe("hosting billing gap fixes", () => {
  let userId = "";
  let accountId = "";
  let adminId = "";

  beforeAll(async () => {
    process.env.APP_ENCRYPTION_KEY =
      process.env.APP_ENCRYPTION_KEY ??
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const admin = await prisma.user.findUniqueOrThrow({ where: { email: "admin@metalbasket.example" } });
    adminId = admin.id;
    const user = await prisma.user.create({
      data: { email: `billing-gap-${stamp}@metalbasket.example`, role: "USER", country: "AE" },
    });
    userId = user.id;
    const account = await prisma.tradingAccount.create({
      data: {
        userId: user.id,
        broker: "PU_PRIME",
        brokerName: "PU Prime",
        mt5Login: `3${stamp}`.slice(0, 8),
        mt5Server: "PUPrime-Demo",
        accountType: "DEMO",
        currency: "USD",
        accessPath: "PAID",
        plan: "SELF_INSTALL",
      },
    });
    accountId = account.id;
    await storeHostedCredential({
      tradingAccountId: accountId,
      password: "SampleHostedPass!99",
      actorId: userId,
      actorRole: "USER",
    });
    await ensureHostedInstance({ tradingAccountId: accountId, folderPath: `D:\\mb\\${accountId}` });
  });

  afterAll(async () => {
    await prisma.notification.deleteMany({ where: { userId: { in: [userId, adminId] } } });
    await prisma.controlCommand.deleteMany({ where: { tradingAccountId: accountId } });
    await prisma.orchestratorJob.deleteMany({
      where: { instance: { tradingAccountId: accountId } },
    });
    await prisma.hostingInvoice.deleteMany({
      where: { subscription: { tradingAccountId: accountId } },
    });
    await prisma.hostingSubscription.deleteMany({ where: { tradingAccountId: accountId } });
    await prisma.hostedInstance.deleteMany({ where: { tradingAccountId: accountId } });
    await prisma.hostedCredential.deleteMany({ where: { tradingAccountId: accountId } });
    await prisma.tradingAccount.deleteMany({ where: { id: accountId } });
    await prisma.auditLog.deleteMany({ where: { actorId: { in: [userId, adminId] } } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it("runs a Stripe test-clock: renew → fail → reminders → grace end → reactivate", async () => {
    const sub = await ensureHostingSubscription({ tradingAccountId: accountId, method: "STRIPE" });
    const clock = await runHostingStripeClock({
      subscriptionId: sub.id,
      events: [
        { type: "renew" },
        { type: "payment_failed" },
        { type: "reminder", day: 0 },
        { type: "reminder", day: 3 },
        { type: "reminder", day: 6 },
        { type: "grace_end" },
        { type: "payment_ok" },
      ],
    });
    expect(clock.reminders.map((r) => r.day)).toEqual([0, 3, 6]);
    expect(clock.subscription.status).toBe("ACTIVE");

    const pause = await prisma.controlCommand.findFirst({
      where: { tradingAccountId: accountId, type: "PAUSE" },
      orderBy: { createdAt: "desc" },
    });
    expect(pause).toBeTruthy();

    const stopBasket = await prisma.controlCommand.findFirst({
      where: { tradingAccountId: accountId, type: "STOP_BASKET" },
    });
    expect(stopBasket).toBeNull();

    const reminders = await prisma.notification.count({
      where: { userId, type: "HOSTING_GRACE_REMINDER" },
    });
    expect(reminders).toBeGreaterThanOrEqual(3);
  });

  it("rejects USDT underpayment and accepts a full amount", async () => {
    const sub = await ensureHostingSubscription({ tradingAccountId: accountId, method: "USDT" });
    const invoice = await issueUsdtHostingInvoice(sub.id);
    const under = await confirmUsdtHostingInvoice({
      invoiceId: invoice.id,
      paidAmountUsd: Number(invoice.amountUsd) - 1,
    });
    expect(under).toMatchObject({ rejected: true, reason: "underpayment" });

    const ok = await confirmUsdtHostingInvoice({
      invoiceId: invoice.id,
      paidAmountUsd: Number(invoice.amountUsd),
      txHash: `sample-tx-${stamp}`,
    });
    expect(ok).toMatchObject({ rejected: false });
    const paid = await prisma.hostingInvoice.findUniqueOrThrow({ where: { id: invoice.id } });
    expect(paid.status).toBe("PAID");
  });

  it("safe-stop never force-closes and shreds after retention", async () => {
    const stop = await applyHostingSafeStop({ tradingAccountId: accountId, actorId: adminId });
    expect(stop.forceClosedPositions).toBe(false);
    expect(stop.policy).toBe("WAIT_UNTIL_FLAT");

    const instance = await prisma.hostedInstance.findUniqueOrThrow({
      where: { tradingAccountId: accountId },
    });
    expect(instance.lastRestartReason).toBe("hosting_lapse_wait_until_flat");

    await prisma.hostingSubscription.updateMany({
      where: { tradingAccountId: accountId },
      data: {
        status: "SUSPENDED",
        currentPeriodEnd: new Date("2020-01-01T00:00:00.000Z"),
      },
    });
    const result = await shredLapsedHostedCredentials({
      now: new Date("2020-03-01T00:00:00.000Z"),
      actorId: adminId,
      actorRole: "ADMIN",
    });
    expect(result.shredded).toContain(accountId);
    const cred = await prisma.hostedCredential.findUniqueOrThrow({
      where: { tradingAccountId: accountId },
    });
    expect(cred.destroyedAt).toBeTruthy();
    expect(cred.ciphertext).toBe("shredded");
  });

  it("alerts user and admins when an instance is degraded", async () => {
    const alert = await alertInstanceDegraded({
      tradingAccountId: accountId,
      reason: "heartbeat_stale_restart_budget_exhausted",
    });
    expect(alert.userId).toBe(userId);
    expect(alert.adminCount).toBeGreaterThanOrEqual(1);
    const userNote = await prisma.notification.findFirst({
      where: { userId, type: "INSTANCE_DEGRADED" },
    });
    expect(userNote?.title).toMatch(/degraded/i);
  });
});
