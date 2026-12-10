import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  cancelHostingSubscription,
  chooseRunPlan,
  connectHostedAccount,
  disconnectHostedAccount,
  enterHostingGrace,
  ensureHostingSubscription,
  extendHostingGrace,
  issueUsdtHostingInvoice,
  loadHostedStatus,
} from "./hosting.js";
import { applyHostingSafeStop } from "./hosting-billing.js";
import { prisma } from "./index.js";
import { storeHostedCredential, ensureHostedInstance } from "./hosted.js";

const stamp = Date.now().toString().slice(-8);

describe("hosting UX and billing helpers", () => {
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
      data: { email: `hosting-${stamp}@metalbasket.example`, role: "USER", country: "AE" },
    });
    userId = user.id;
    const account = await prisma.tradingAccount.create({
      data: {
        userId: user.id,
        broker: "PU_PRIME",
        brokerName: "PU Prime",
        mt5Login: `5${stamp}`.slice(0, 8),
        mt5Server: "PUPrime-Demo",
        accountType: "DEMO",
        currency: "USD",
        accessPath: "PAID",
        plan: "SELF_INSTALL",
      },
    });
    accountId = account.id;
  });

  afterAll(async () => {
    await prisma.orchestratorJob.deleteMany({
      where: { instance: { tradingAccountId: accountId } },
    });
    await prisma.hostingInvoice.deleteMany({
      where: { subscription: { tradingAccountId: accountId } },
    });
    await prisma.hostingSubscription.deleteMany({ where: { tradingAccountId: accountId } });
    await prisma.hostedInstance.deleteMany({ where: { tradingAccountId: accountId } });
    await prisma.hostedCredential.deleteMany({ where: { tradingAccountId: accountId } });
    await prisma.consentRecord.deleteMany({ where: { userId } });
    await prisma.tradingAccount.deleteMany({ where: { id: accountId } });
    await prisma.auditLog.deleteMany({ where: { actorId: { in: [userId, adminId] } } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it("refuses hosted plan choice and connect while the flag is off", async () => {
    await expect(chooseRunPlan({ tradingAccountId: accountId, userId, plan: "HOSTED" })).rejects.toThrow(
      /HOSTED_PLAN_ENABLED=false/,
    );
    await expect(
      connectHostedAccount({
        tradingAccountId: accountId,
        userId,
        actorRole: "USER",
        password: "SampleHostedPass!99",
        authorised: true,
        method: "STRIPE",
      }),
    ).rejects.toThrow(/HOSTED_PLAN_ENABLED=false/);

    const self = await chooseRunPlan({ tradingAccountId: accountId, userId, plan: "SELF_INSTALL" });
    expect(self.plan).toBe("SELF_INSTALL");
  });

  it("tracks subscription grace, invoices, cancel, disconnect and safe-stop", async () => {
    await storeHostedCredential({
      tradingAccountId: accountId,
      password: "SampleHostedPass!99",
      actorId: userId,
      actorRole: "USER",
    });
    await ensureHostedInstance({ tradingAccountId: accountId, folderPath: `C:\\mb\\${accountId}` });
    const sub = await ensureHostingSubscription({ tradingAccountId: accountId, method: "USDT" });
    const invoice = await issueUsdtHostingInvoice(sub.id);
    expect(invoice.status).toBe("OPEN");

    const grace = await enterHostingGrace(sub.id);
    expect(grace.status).toBe("GRACE");
    expect(grace.graceEndsAt).toBeTruthy();

    const extended = await extendHostingGrace({
      subscriptionId: sub.id,
      days: 3,
      actorId: adminId,
      actorRole: "ADMIN",
      reason: "sample-scaffold-extend",
    });
    expect(extended.status).toBe("GRACE");

    await applyHostingSafeStop({ tradingAccountId: accountId, actorId: adminId });
    const afterStop = await prisma.hostingSubscription.findUniqueOrThrow({ where: { id: sub.id } });
    expect(afterStop.status).toBe("SUSPENDED");

    await cancelHostingSubscription({
      subscriptionId: sub.id,
      actorId: userId,
      actorRole: "USER",
    });

    const disconnected = await disconnectHostedAccount({
      tradingAccountId: accountId,
      userId,
      actorRole: "USER",
      openPositions: "WAIT_UNTIL_FLAT",
    });
    expect(disconnected.disconnected).toBe(true);

    const status = await loadHostedStatus(accountId);
    expect(status.hostedPlanEnabled).toBe(false);
    expect(status.credentialStored).toBe(false);
    expect(status.subscription?.status).toBe("CANCELLED");
  });
});
