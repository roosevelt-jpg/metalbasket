import { afterAll, describe, expect, it } from "vitest";
import {
  createSignalsGroupInvite,
  enforceAccessExpiry,
  kickUserFromSignalsGroup,
  markTelegramGroupJoined,
  revokeAccessOnExpiry,
  tradingAccountBotAllowed,
  userAccessEntitled,
} from "./index.js";
import { prisma } from "./index.js";
import { buildControlEnvelope } from "./admin.js";

describe("telegram group + access expiry", () => {
  afterAll(async () => {
    const leftovers = await prisma.user.findMany({
      where: { email: { startsWith: "access-exp-" } },
      select: { id: true },
    });
    const ids = leftovers.map((u) => u.id);
    if (ids.length > 0) {
      await prisma.controlCommand.deleteMany({ where: { tradingAccount: { userId: { in: ids } } } });
      await prisma.notification.deleteMany({ where: { userId: { in: ids } } });
      await prisma.auditLog.deleteMany({ where: { targetId: { in: ids } } });
      await prisma.hostingInvoice.deleteMany({
        where: { subscription: { tradingAccount: { userId: { in: ids } } } },
      });
      await prisma.hostingSubscription.deleteMany({ where: { tradingAccount: { userId: { in: ids } } } });
      await prisma.hostedInstance.deleteMany({ where: { tradingAccount: { userId: { in: ids } } } });
      await prisma.tradingAccount.deleteMany({ where: { userId: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
    await prisma.$disconnect();
  });

  async function seedUser(tag: string) {
    const stamp = Date.now().toString().slice(-7);
    const user = await prisma.user.create({
      data: {
        email: `access-exp-${tag}-${stamp}@metalbasket.example`,
        role: "USER",
        status: "ACTIVE",
        country: "AE",
        telegramChatId: `tg-${tag}-${stamp}`,
        telegramLinkedAt: new Date(),
        accessExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
    const account = await prisma.tradingAccount.create({
      data: {
        userId: user.id,
        broker: "PU_PRIME",
        brokerName: "PU Prime",
        mt5Login: `6${stamp}`,
        mt5Server: "PUPrime-Demo",
        accountType: "DEMO",
        currency: "USD",
        accessPath: "PAID",
        plan: "HOSTED",
        referralStatus: "NOT_SUBMITTED",
        payments: {
          create: {
            userId: user.id,
            method: "STRIPE",
            amount: "50",
            currency: "USD",
            status: "CONFIRMED",
            stripePaymentIntentId: `pi_access_${tag}_${stamp}`,
          },
        },
        subscription: {
          create: {
            method: "STRIPE",
            status: "ACTIVE",
            priceUsd: "50",
            currentPeriodStart: new Date(),
            currentPeriodEnd: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
        },
      },
    });
    return { user, account };
  }

  it("issues a dry-run group invite when access is active", async () => {
    process.env.TELEGRAM_BOT_TOKEN = "dummy";
    delete process.env.TELEGRAM_SIGNALS_GROUP_ID;
    const { user } = await seedUser("invite");
    const invite = await createSignalsGroupInvite(user.id);
    expect(invite.ok).toBe(true);
    expect(invite.inviteLink).toContain("dry-run");
    await markTelegramGroupJoined(user.id);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after.telegramInGroup).toBe(true);
  });

  it("kicks from group and pauses bot when access expires", async () => {
    process.env.TELEGRAM_BOT_TOKEN = "dummy";
    const { user, account } = await seedUser("revoke");
    await markTelegramGroupJoined(user.id);
    const result = await revokeAccessOnExpiry({
      userId: user.id,
      reason: "test_expire",
    });
    expect(result.kicked.kicked).toBe(true);
    expect(result.pause.pausedAccounts).toBe(1);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after.telegramInGroup).toBe(false);
    expect(after.telegramGroupKickedAt).toBeTruthy();
    expect(after.accessExpiresAt!.getTime()).toBeLessThanOrEqual(Date.now());
    expect(await tradingAccountBotAllowed(account.id)).toBe(false);
    const envelope = await buildControlEnvelope(account.id);
    expect(envelope.runState.accountPaused).toBe(true);
    expect(new Date(envelope.lease.expiresAt).getTime()).toBeLessThanOrEqual(Date.now() + 1000);
  });

  it("enforceAccessExpiry runs hosting grace end and kicks", async () => {
    process.env.TELEGRAM_BOT_TOKEN = "dummy";
    const { user, account } = await seedUser("grace");
    await markTelegramGroupJoined(user.id);
    await prisma.hostingSubscription.update({
      where: { tradingAccountId: account.id },
      data: { status: "GRACE", graceEndsAt: new Date(Date.now() - 60_000) },
    });
    const out = await enforceAccessExpiry(new Date());
    expect(out.enforced).toBeGreaterThan(0);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after.telegramInGroup).toBe(false);
    const sub = await prisma.hostingSubscription.findUniqueOrThrow({
      where: { tradingAccountId: account.id },
    });
    expect(sub.status).toBe("SUSPENDED");
    const pause = await prisma.controlCommand.findFirst({
      where: { tradingAccountId: account.id, type: "PAUSE" },
    });
    expect(pause).toBeTruthy();
  });

  it("denies group invite when access is expired", async () => {
    const { user } = await seedUser("deny");
    await prisma.user.update({
      where: { id: user.id },
      data: { accessExpiresAt: new Date(Date.now() - 1000) },
    });
    const access = await userAccessEntitled(user.id);
    expect(access.entitled).toBe(false);
    const invite = await createSignalsGroupInvite(user.id);
    expect(invite.ok).toBe(false);
    const kick = await kickUserFromSignalsGroup(user.id);
    expect(kick.kicked || kick.skipped).toBeTruthy();
  });
});
