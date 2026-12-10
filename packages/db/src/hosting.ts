import type { PaymentMethod, Role, SubscriptionStatus } from "@prisma/client";
import {
  assertHostedConnectAllowed,
  destroyHostedCredential,
  ensureHostedInstance,
  isHostedPlanEnabled,
  scheduleOrchestratorJob,
  storeHostedCredential,
} from "./hosted.js";
import { prisma } from "./index.js";

const HOSTED_CONSENT_VERSION = "2026-12-10";

async function feeUsd(): Promise<number> {
  const row = await prisma.appSetting.findUnique({ where: { key: "HOSTED_FEE_USD" } });
  return typeof row?.value === "number" ? row.value : 50;
}

async function graceDays(): Promise<number> {
  const row = await prisma.appSetting.findUnique({ where: { key: "HOSTING_GRACE_DAYS" } });
  return typeof row?.value === "number" ? row.value : 7;
}

export async function chooseRunPlan(input: {
  tradingAccountId: string;
  userId: string;
  plan: "SELF_INSTALL" | "HOSTED";
}) {
  const account = await prisma.tradingAccount.findFirst({
    where: { id: input.tradingAccountId, userId: input.userId },
  });
  if (!account) throw new Error("Account not found.");
  if (input.plan === "HOSTED" && !(await isHostedPlanEnabled())) {
    throw new Error("Hosted plan is disabled (HOSTED_PLAN_ENABLED=false).");
  }
  return prisma.tradingAccount.update({
    where: { id: account.id },
    data: { plan: input.plan },
  });
}

/**
 * Public connect path. Requires flag, consent, and password.
 * Password is encrypted immediately; never logged.
 */
export async function connectHostedAccount(input: {
  tradingAccountId: string;
  userId: string;
  actorRole: Role;
  password: string;
  presetName?: string;
  authorised: boolean;
  method: PaymentMethod;
  ip?: string;
}) {
  await assertHostedConnectAllowed();
  if (!input.authorised) throw new Error("HOSTED_AUTHORISATION consent is required.");
  if (!input.password || input.password.length < 8) {
    throw new Error("MT5 master password is required.");
  }

  const account = await prisma.tradingAccount.findFirst({
    where: { id: input.tradingAccountId, userId: input.userId },
  });
  if (!account) throw new Error("Account not found.");

  await prisma.consentRecord.create({
    data: {
      userId: input.userId,
      kind: "HOSTED_AUTHORISATION",
      version: HOSTED_CONSENT_VERSION,
      ip: input.ip,
    },
  });

  await storeHostedCredential({
    tradingAccountId: account.id,
    password: input.password,
    actorId: input.userId,
    actorRole: input.actorRole,
  });

  await prisma.tradingAccount.update({
    where: { id: account.id },
    data: { plan: "HOSTED" },
  });

  const subscription = await ensureHostingSubscription({
    tradingAccountId: account.id,
    method: input.method,
  });

  // Provision only after first hosting payment is confirmed (billing step).
  return {
    accountId: account.id,
    subscriptionId: subscription.id,
    status: subscription.status,
    provisioned: false as const,
    presetName: input.presetName ?? "Balanced",
  };
}

export async function ensureHostingSubscription(input: {
  tradingAccountId: string;
  method: PaymentMethod;
}) {
  const price = await feeUsd();
  const start = new Date();
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return prisma.hostingSubscription.upsert({
    where: { tradingAccountId: input.tradingAccountId },
    create: {
      tradingAccountId: input.tradingAccountId,
      method: input.method,
      status: "ACTIVE",
      priceUsd: price,
      currentPeriodStart: start,
      currentPeriodEnd: end,
    },
    update: {
      method: input.method,
      priceUsd: price,
    },
  });
}

export async function issueUsdtHostingInvoice(subscriptionId: string) {
  const sub = await prisma.hostingSubscription.findUniqueOrThrow({ where: { id: subscriptionId } });
  const periodStart = sub.currentPeriodEnd;
  const periodEnd = new Date(periodStart);
  periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);
  const dueAt = new Date(periodStart);
  return prisma.hostingInvoice.create({
    data: {
      subscriptionId: sub.id,
      periodStart,
      periodEnd,
      amountUsd: sub.priceUsd,
      status: "OPEN",
      dueAt,
    },
  });
}

/** Scaffold: mark hosting Stripe checkout paid and enqueue PROVISION (no live Stripe). */
export async function applyHostingCheckoutCompleted(input: {
  tradingAccountId: string;
  stripeSubscriptionId: string;
  actorId?: string;
}) {
  if (!(await isHostedPlanEnabled())) {
    throw new Error("Hosted plan is disabled (HOSTED_PLAN_ENABLED=false).");
  }
  const sub = await ensureHostingSubscription({
    tradingAccountId: input.tradingAccountId,
    method: "STRIPE",
  });
  const updated = await prisma.hostingSubscription.update({
    where: { id: sub.id },
    data: {
      status: "ACTIVE",
      stripeSubscriptionId: input.stripeSubscriptionId,
    },
  });
  const instance = await ensureHostedInstance({ tradingAccountId: input.tradingAccountId });
  const job = await scheduleOrchestratorJob({
    type: "PROVISION",
    instanceId: instance.id,
    hostId: instance.hostId ?? undefined,
    createdById: input.actorId,
  });
  return { subscription: updated, job };
}

export async function enterHostingGrace(subscriptionId: string) {
  const days = await graceDays();
  const graceEndsAt = new Date();
  graceEndsAt.setUTCDate(graceEndsAt.getUTCDate() + days);
  return prisma.hostingSubscription.update({
    where: { id: subscriptionId },
    data: { status: "GRACE", graceEndsAt },
  });
}

export async function extendHostingGrace(input: {
  subscriptionId: string;
  days: number;
  actorId: string;
  actorRole: Role;
  reason: string;
}) {
  if (input.actorRole !== "ADMIN") throw new Error("Admin only.");
  if (!input.reason.trim()) throw new Error("Reason is required.");
  const sub = await prisma.hostingSubscription.findUniqueOrThrow({ where: { id: input.subscriptionId } });
  const base = sub.graceEndsAt && sub.graceEndsAt > new Date() ? sub.graceEndsAt : new Date();
  const graceEndsAt = new Date(base);
  graceEndsAt.setUTCDate(graceEndsAt.getUTCDate() + input.days);
  const updated = await prisma.hostingSubscription.update({
    where: { id: sub.id },
    data: { status: "GRACE", graceEndsAt },
  });
  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: "HOSTING_GRACE_EXTEND",
      targetType: "HostingSubscription",
      targetId: sub.id,
      before: { graceEndsAt: sub.graceEndsAt?.toISOString() ?? null, status: sub.status },
      after: { graceEndsAt: graceEndsAt.toISOString(), status: "GRACE", reason: input.reason },
    },
  });
  return updated;
}

export async function cancelHostingSubscription(input: {
  subscriptionId: string;
  actorId: string;
  actorRole: Role;
  atPeriodEnd?: boolean;
}) {
  const sub = await prisma.hostingSubscription.findUniqueOrThrow({
    where: { id: input.subscriptionId },
    include: { tradingAccount: true },
  });
  if (sub.tradingAccount.userId !== input.actorId && input.actorRole !== "ADMIN") {
    throw new Error("Not allowed.");
  }
  const updated = await prisma.hostingSubscription.update({
    where: { id: sub.id },
    data: input.atPeriodEnd
      ? { cancelAtPeriodEnd: true }
      : { status: "CANCELLED", cancelAtPeriodEnd: false },
  });
  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: "HOSTING_CANCEL",
      targetType: "HostingSubscription",
      targetId: sub.id,
      after: { status: updated.status, cancelAtPeriodEnd: updated.cancelAtPeriodEnd },
    },
  });
  return updated;
}

/** After grace lapses: safe-stop (pause entries via DEPROVISION job once flat policy). */
export async function applyHostingSafeStop(input: {
  tradingAccountId: string;
  actorId?: string;
}) {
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
      data: { status: "STOPPING" },
    });
  }
  await prisma.hostingSubscription.updateMany({
    where: { tradingAccountId: input.tradingAccountId },
    data: { status: "SUSPENDED" },
  });
  return { stopped: true as const };
}

export async function disconnectHostedAccount(input: {
  tradingAccountId: string;
  userId: string;
  actorRole: Role;
  openPositions: "WAIT_UNTIL_FLAT" | "CLOSE_NOW";
}) {
  const account = await prisma.tradingAccount.findFirst({
    where: { id: input.tradingAccountId, userId: input.userId },
  });
  if (!account) throw new Error("Account not found.");

  const instance = await prisma.hostedInstance.findUnique({
    where: { tradingAccountId: account.id },
  });
  if (instance) {
    await scheduleOrchestratorJob({
      type: "DEPROVISION",
      instanceId: instance.id,
      hostId: instance.hostId ?? undefined,
      createdById: input.userId,
    });
    await prisma.hostedInstance.update({
      where: { id: instance.id },
      data: {
        status: input.openPositions === "CLOSE_NOW" ? "STOPPING" : "STOPPING",
        lastRestartReason: `disconnect:${input.openPositions}`,
      },
    });
  }

  await destroyHostedCredential({
    tradingAccountId: account.id,
    actorId: input.userId,
    actorRole: input.actorRole,
  });
  await prisma.tradingAccount.update({
    where: { id: account.id },
    data: { plan: "SELF_INSTALL" },
  });
  await prisma.hostingSubscription.updateMany({
    where: { tradingAccountId: account.id, status: { not: "CANCELLED" } },
    data: { status: "CANCELLED", cancelAtPeriodEnd: false },
  });
  await prisma.auditLog.create({
    data: {
      actorId: input.userId,
      actorRole: input.actorRole,
      action: "HOSTED_DISCONNECT",
      targetType: "TradingAccount",
      targetId: account.id,
      after: { openPositions: input.openPositions },
    },
  });
  return { disconnected: true as const };
}

export async function loadHostedStatus(tradingAccountId: string) {
  const [credential, instance, subscription, enabled] = await Promise.all([
    prisma.hostedCredential.findUnique({ where: { tradingAccountId } }),
    prisma.hostedInstance.findUnique({
      where: { tradingAccountId },
      include: { host: true },
    }),
    prisma.hostingSubscription.findUnique({
      where: { tradingAccountId },
      include: { invoices: { orderBy: { dueAt: "desc" }, take: 12 } },
    }),
    isHostedPlanEnabled(),
  ]);
  return {
    hostedPlanEnabled: enabled,
    credentialStored: Boolean(credential && !credential.destroyedAt),
    credentialLastUsedAt: credential?.lastUsedAt?.toISOString() ?? null,
    instance: instance
      ? {
          id: instance.id,
          status: instance.status,
          folderPath: instance.folderPath,
          startedAt: instance.startedAt?.toISOString() ?? null,
          restartsLast24h: instance.restartsLast24h,
          lastRestartReason: instance.lastRestartReason,
          memoryMb: instance.memoryMb,
          host: instance.host
            ? {
                id: instance.host.id,
                name: instance.host.name,
                region: instance.host.region,
                status: instance.host.status,
                brokerPingMs: instance.host.brokerPingMs,
              }
            : null,
        }
      : null,
    subscription: subscription
      ? {
          id: subscription.id,
          method: subscription.method,
          status: subscription.status as SubscriptionStatus,
          priceUsd: subscription.priceUsd.toString(),
          currentPeriodEnd: subscription.currentPeriodEnd.toISOString(),
          cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
          graceEndsAt: subscription.graceEndsAt?.toISOString() ?? null,
          invoices: subscription.invoices.map((invoice) => ({
            id: invoice.id,
            amountUsd: invoice.amountUsd.toString(),
            status: invoice.status,
            dueAt: invoice.dueAt.toISOString(),
          })),
        }
      : null,
  };
}

export async function listHostsForAdmin() {
  const hosts = await prisma.host.findMany({
    orderBy: { name: "asc" },
    include: {
      instances: { include: { tradingAccount: { select: { mt5Login: true, user: { select: { email: true } } } } } },
      jobs: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
  const totalCapacity = hosts.reduce((sum, host) => sum + host.capacity, 0);
  const running = hosts.reduce(
    (sum, host) => sum + host.instances.filter((i) => i.status === "RUNNING").length,
    0,
  );
  const degraded = hosts.reduce(
    (sum, host) => sum + host.instances.filter((i) => i.status === "DEGRADED").length,
    0,
  );
  const usagePct = totalCapacity > 0 ? Math.round((running / totalCapacity) * 1000) / 10 : 0;
  const pings = hosts.map((h) => h.brokerPingMs).filter((v): v is number => typeof v === "number");
  const avgPing = pings.length ? Math.round(pings.reduce((a, b) => a + b, 0) / pings.length) : null;
  return {
    hostedPlanEnabled: await isHostedPlanEnabled(),
    kpis: {
      hosts: hosts.length,
      totalCapacity,
      running,
      usagePct,
      degraded,
      avgPing,
    },
    hosts: hosts.map((host) => ({
      id: host.id,
      name: host.name,
      region: host.region,
      status: host.status,
      capacity: host.capacity,
      instanceCount: host.instances.length,
      cpuPct: host.cpuPct?.toString() ?? null,
      ramPct: host.ramPct?.toString() ?? null,
      diskPct: host.diskPct?.toString() ?? null,
      brokerPingMs: host.brokerPingMs,
      windowsBuild: host.windowsBuild,
      mt5Build: host.mt5Build,
      agentVersion: host.agentVersion,
      lastSeenAt: host.lastSeenAt?.toISOString() ?? null,
      instances: host.instances.map((instance) => ({
        id: instance.id,
        status: instance.status,
        login: instance.tradingAccount.mt5Login,
        email: instance.tradingAccount.user.email,
        uptimeStartedAt: instance.startedAt?.toISOString() ?? null,
        restartsLast24h: instance.restartsLast24h,
        memoryMb: instance.memoryMb,
      })),
      jobs: host.jobs.map((job) => ({
        id: job.id,
        type: job.type,
        status: job.status,
        error: job.error,
        createdAt: job.createdAt.toISOString(),
      })),
    })),
  };
}
