import type { Role } from "@prisma/client";
import { destroyHostedCredential, scheduleOrchestratorJob } from "./hosted.js";
import { prisma } from "./index.js";
import { notify } from "./notify.js";

async function retentionDays(): Promise<number> {
  const row = await prisma.appSetting.findUnique({
    where: { key: "CREDENTIAL_RETENTION_DAYS_AFTER_LAPSE" },
  });
  return typeof row?.value === "number" ? row.value : 30;
}

/**
 * Stripe test-clock style state machine (no live Stripe).
 * Events are applied in order at logical times for deterministic tests.
 */
export type HostingClockEvent =
  | { type: "renew" }
  | { type: "payment_failed" }
  | { type: "reminder"; day: 0 | 3 | 6 }
  | { type: "grace_end" }
  | { type: "payment_ok" };

export async function runHostingStripeClock(input: {
  subscriptionId: string;
  events: HostingClockEvent[];
  now?: Date;
}) {
  let sub = await prisma.hostingSubscription.findUniqueOrThrow({
    where: { id: input.subscriptionId },
    include: { tradingAccount: true },
  });
  const reminders: { day: number; at: string }[] = [];
  let now = input.now ?? new Date();

  for (const event of input.events) {
    if (event.type === "renew") {
      const start = sub.currentPeriodEnd;
      const end = new Date(start);
      end.setUTCMonth(end.getUTCMonth() + 1);
      sub = await prisma.hostingSubscription.update({
        where: { id: sub.id },
        data: {
          status: "ACTIVE",
          currentPeriodStart: start,
          currentPeriodEnd: end,
          graceEndsAt: null,
        },
        include: { tradingAccount: true },
      });
      await prisma.hostingInvoice.create({
        data: {
          subscriptionId: sub.id,
          periodStart: start,
          periodEnd: end,
          amountUsd: sub.priceUsd,
          status: "PAID",
          dueAt: start,
          stripeInvoiceId: `in_test_${start.getTime()}`,
        },
      });
    }

    if (event.type === "payment_failed") {
      const days = await graceDays();
      const graceEndsAt = new Date(now);
      graceEndsAt.setUTCDate(graceEndsAt.getUTCDate() + days);
      sub = await prisma.hostingSubscription.update({
        where: { id: sub.id },
        data: { status: "GRACE", graceEndsAt },
        include: { tradingAccount: true },
      });
    }

    if (event.type === "reminder") {
      reminders.push({ day: event.day, at: now.toISOString() });
      await notify({
        userId: sub.tradingAccount.userId,
        type: "HOSTING_GRACE_REMINDER",
        severity: "WARNING",
        title: `Hosting payment reminder (day ${event.day})`,
        body: "Sample reminder. Update your hosting payment to avoid suspension. No MT5 password is requested.",
        link: "/app/billing",
      });
    }

    if (event.type === "grace_end") {
      await applyHostingSafeStop({
        tradingAccountId: sub.tradingAccountId,
        actorId: sub.tradingAccount.userId,
      });
      sub = await prisma.hostingSubscription.findUniqueOrThrow({
        where: { id: sub.id },
        include: { tradingAccount: true },
      });
    }

    if (event.type === "payment_ok") {
      sub = await prisma.hostingSubscription.update({
        where: { id: sub.id },
        data: { status: "ACTIVE", graceEndsAt: null },
        include: { tradingAccount: true },
      });
      const { syncAccessExpiryFromHosting } = await import("./access-enforcement.js");
      await syncAccessExpiryFromHosting(sub.id);
      const instance = await prisma.hostedInstance.findUnique({
        where: { tradingAccountId: sub.tradingAccountId },
      });
      if (instance && (instance.status === "STOPPING" || instance.status === "STOPPED")) {
        await scheduleOrchestratorJob({
          type: "PROVISION",
          instanceId: instance.id,
          hostId: instance.hostId ?? undefined,
          createdById: sub.tradingAccount.userId,
        });
        await prisma.hostedInstance.update({
          where: { id: instance.id },
          data: { status: "QUEUED", lastRestartReason: "hosting_payment_reactivated" },
        });
      }
    }

    // Advance logical clock slightly between events for ordering.
    now = new Date(now.getTime() + 60_000);
  }

  return { subscription: sub, reminders };
}

async function graceDays(): Promise<number> {
  const row = await prisma.appSetting.findUnique({ where: { key: "HOSTING_GRACE_DAYS" } });
  return typeof row?.value === "number" ? row.value : 7;
}

/** Confirm a USDT hosting invoice; underpayment is rejected. */
export async function confirmUsdtHostingInvoice(input: {
  invoiceId: string;
  paidAmountUsd: number;
  txHash?: string;
}) {
  const invoice = await prisma.hostingInvoice.findUniqueOrThrow({
    where: { id: input.invoiceId },
    include: { subscription: true },
  });
  if (invoice.status === "PAID") return { alreadyPaid: true as const, invoice };
  const due = Number(invoice.amountUsd);
  if (input.paidAmountUsd + 1e-6 < due) {
    return {
      rejected: true as const,
      reason: "underpayment" as const,
      dueUsd: due,
      paidAmountUsd: input.paidAmountUsd,
    };
  }
  const paid = await prisma.hostingInvoice.update({
    where: { id: invoice.id },
    data: { status: "PAID" },
  });
  await prisma.hostingSubscription.update({
    where: { id: invoice.subscriptionId },
    data: { status: "ACTIVE", graceEndsAt: null },
  });
  return { rejected: false as const, invoice: paid, txHash: input.txHash ?? null };
}

/**
 * Safe-stop on lapse: pause new entries, mark terminal STOPPING with wait-until-flat.
 * Never issues STOP_BASKET / force-close. Broker stops stay in place.
 */
export async function applyHostingSafeStop(input: {
  tradingAccountId: string;
  actorId?: string;
}) {
  const account = await prisma.tradingAccount.findUnique({
    where: { id: input.tradingAccountId },
  });
  if (!account) throw new Error("Account not found.");

  await prisma.controlCommand.create({
    data: {
      tradingAccountId: account.id,
      type: "PAUSE",
      scope: "ALL",
      nonce: `hosting-safe-stop-${Date.now()}`,
      issuedById: input.actorId ?? account.userId,
      issuedByRole: "ADMIN",
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });

  const instance = await prisma.hostedInstance.findUnique({
    where: { tradingAccountId: input.tradingAccountId },
  });
  if (instance) {
    await scheduleOrchestratorJob({
      type: "DEPROVISION",
      instanceId: instance.id,
      hostId: instance.hostId ?? undefined,
      createdById: input.actorId,
    });
    await prisma.hostedInstance.update({
      where: { id: instance.id },
      data: {
        status: "STOPPING",
        lastRestartReason: "hosting_lapse_wait_until_flat",
      },
    });
  }

  await prisma.hostingSubscription.updateMany({
    where: { tradingAccountId: input.tradingAccountId },
    data: { status: "SUSPENDED" },
  });

  // Kick from Telegram signals group + mark access expired (bot already PAUSE'd above).
  const { kickUserFromSignalsGroup } = await import("./telegram.js");
  await prisma.user.update({
    where: { id: account.userId },
    data: { accessExpiresAt: new Date() },
  });
  await kickUserFromSignalsGroup(account.userId).catch(() => undefined);

  return {
    stopped: true as const,
    forceClosedPositions: false as const,
    policy: "WAIT_UNTIL_FLAT" as const,
    telegramGroupRemoved: true as const,
  };
}

/** Crypto-shred credentials retained after lapse/cancel once retention days elapse. */
export async function shredLapsedHostedCredentials(input?: {
  now?: Date;
  actorId?: string;
  actorRole?: Role;
}) {
  const now = input?.now ?? new Date();
  const days = await retentionDays();
  const cutoff = new Date(now);
  cutoff.setUTCDate(cutoff.getUTCDate() - days);

  const candidates = await prisma.hostingSubscription.findMany({
    where: {
      status: { in: ["SUSPENDED", "CANCELLED"] },
      currentPeriodEnd: { lte: cutoff },
      tradingAccount: {
        hostedCredential: { destroyedAt: null },
      },
    },
    select: { tradingAccountId: true },
  });

  const shredded: string[] = [];
  for (const row of candidates) {
    await destroyHostedCredential({
      tradingAccountId: row.tradingAccountId,
      actorId: input?.actorId,
      actorRole: input?.actorRole,
    });
    shredded.push(row.tradingAccountId);
  }
  return { retentionDays: days, shredded };
}

export async function alertInstanceDegraded(input: {
  tradingAccountId: string;
  reason: string;
}) {
  const account = await prisma.tradingAccount.findUniqueOrThrow({
    where: { id: input.tradingAccountId },
    include: { user: true },
  });
  const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
  await notify({
    userId: account.userId,
    type: "INSTANCE_DEGRADED",
    severity: "CRITICAL",
    title: "Hosted terminal degraded",
    body: `Sample alert. Instance marked degraded (${input.reason}). Open positions keep broker stops.`,
    link: `/app/accounts/${account.id}?tab=device`,
  });
  for (const admin of admins) {
    await notify({
      userId: admin.id,
      type: "INSTANCE_DEGRADED",
      severity: "CRITICAL",
      title: `Degraded: ${account.mt5Login}`,
      body: `Sample admin alert. reason=${input.reason}`,
      link: `/admin/accounts/${account.id}`,
    });
  }
  return { userId: account.userId, adminCount: admins.length };
}
