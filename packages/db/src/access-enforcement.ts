import { prisma } from "./index.js";
import { kickUserFromSignalsGroup } from "./telegram.js";

/** True when the user may receive a signals-group invite and keep the bot entering. */
export async function userAccessEntitled(userId: string, now = new Date()): Promise<{
  entitled: boolean;
  reason?: string;
  accessExpiresAt: Date | null;
}> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      status: true,
      accessExpiresAt: true,
      tradingAccounts: {
        select: {
          id: true,
          status: true,
          plan: true,
          referralStatus: true,
          accessPath: true,
          subscription: { select: { status: true, currentPeriodEnd: true, graceEndsAt: true } },
          payments: { where: { status: "CONFIRMED" }, select: { id: true }, take: 1 },
        },
      },
    },
  });
  if (!user) return { entitled: false, reason: "user_missing", accessExpiresAt: null };
  if (user.status === "SUSPENDED") {
    return { entitled: false, reason: "suspended", accessExpiresAt: user.accessExpiresAt };
  }
  if (user.accessExpiresAt && user.accessExpiresAt <= now) {
    return { entitled: false, reason: "access_expired", accessExpiresAt: user.accessExpiresAt };
  }

  const accounts = user.tradingAccounts.filter((a) => a.status === "ACTIVE");
  if (accounts.length === 0) {
    return { entitled: false, reason: "no_active_account", accessExpiresAt: user.accessExpiresAt };
  }

  let anyOk = false;
  for (const account of accounts) {
    const sub = account.subscription;
    if (account.plan === "HOSTED" || sub) {
      if (!sub || sub.status === "SUSPENDED" || sub.status === "CANCELLED") {
        continue;
      }
      if (sub.status === "GRACE" && sub.graceEndsAt && sub.graceEndsAt <= now) {
        continue;
      }
      anyOk = true;
      break;
    }
    // Self-install: referral verified or paid access confirmed.
    if (account.accessPath === "REFERRAL" && account.referralStatus === "VERIFIED") {
      anyOk = true;
      break;
    }
    if (account.accessPath === "PAID" && account.payments.length > 0) {
      anyOk = true;
      break;
    }
    // Demo onboarding before verification still allows dashboard Telegram link for testing,
    // but bot entries stay gated by lease/referral in production flows — treat as entitled
    // only when not past accessExpiresAt (already checked).
    if (account.referralStatus === "NOT_SUBMITTED" && !user.accessExpiresAt) {
      anyOk = true;
      break;
    }
  }

  if (!anyOk) {
    return { entitled: false, reason: "subscription_inactive", accessExpiresAt: user.accessExpiresAt };
  }
  return { entitled: true, accessExpiresAt: user.accessExpiresAt };
}

export async function tradingAccountBotAllowed(tradingAccountId: string, now = new Date()): Promise<boolean> {
  const account = await prisma.tradingAccount.findUnique({
    where: { id: tradingAccountId },
    select: {
      userId: true,
      status: true,
      plan: true,
      subscription: { select: { status: true, graceEndsAt: true } },
    },
  });
  if (!account || account.status !== "ACTIVE") return false;
  const access = await userAccessEntitled(account.userId, now);
  if (!access.entitled) return false;
  if (account.plan === "HOSTED" || account.subscription) {
    const st = account.subscription?.status;
    if (!st || st === "SUSPENDED" || st === "CANCELLED") return false;
    if (st === "GRACE" && account.subscription?.graceEndsAt && account.subscription.graceEndsAt <= now) {
      return false;
    }
  }
  return true;
}

/** Pause new entries on all of a user's accounts (does not force-close baskets). */
export async function pauseUserBots(input: {
  userId: string;
  reason: string;
  actorId?: string;
}) {
  const accounts = await prisma.tradingAccount.findMany({
    where: { userId: input.userId, status: "ACTIVE" },
    select: { id: true },
  });
  const issued = [];
  for (const account of accounts) {
    const cmd = await prisma.controlCommand.create({
      data: {
        tradingAccountId: account.id,
        type: "PAUSE",
        scope: "ALL",
        nonce: `access-expire-${account.id}-${Date.now()}`,
        issuedById: input.actorId ?? input.userId,
        issuedByRole: "ADMIN",
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    issued.push(cmd.id);
  }
  return { pausedAccounts: accounts.length, commandIds: issued, reason: input.reason };
}

/**
 * On subscription / access expiry: kick from Telegram signals group and pause the bot.
 * Safe-stop policy: pause entries only; open baskets keep broker stops (no force-close).
 */
export async function revokeAccessOnExpiry(input: {
  userId: string;
  reason: string;
  actorId?: string;
  expireAccessAt?: Date | null;
}) {
  const now = input.expireAccessAt ?? new Date();
  await prisma.user.update({
    where: { id: input.userId },
    data: { accessExpiresAt: now },
  });

  const kick = await kickUserFromSignalsGroup(input.userId);
  const pause = await pauseUserBots({
    userId: input.userId,
    reason: input.reason,
    actorId: input.actorId,
  });

  await prisma.auditLog.create({
    data: {
      actorId: input.actorId ?? input.userId,
      actorRole: "ADMIN",
      action: "ACCESS_EXPIRED",
      targetType: "User",
      targetId: input.userId,
      after: {
        reason: input.reason,
        kicked: kick.kicked,
        telegramSkipped: kick.skipped ?? null,
        pausedAccounts: pause.pausedAccounts,
      },
    },
  }).catch(() => undefined);

  try {
    const { notify } = await import("./notify.js");
    await notify({
      userId: input.userId,
      type: "HOSTING_GRACE_REMINDER",
      severity: "CRITICAL",
      title: "Access expired — bot paused",
      body: "Your subscription/access ended. You were removed from the Telegram signals group and the bot will not open new entries. Open baskets keep broker stops until they exit.",
      link: "/app/billing",
    });
  } catch {
    /* ignore notify failures */
  }

  return { kicked: kick, pause };
}

/** Sync user.accessExpiresAt from an active hosting period (or grace end). */
export async function syncAccessExpiryFromHosting(subscriptionId: string) {
  const sub = await prisma.hostingSubscription.findUnique({
    where: { id: subscriptionId },
    include: { tradingAccount: { select: { userId: true } } },
  });
  if (!sub) return null;
  const end =
    sub.status === "GRACE" && sub.graceEndsAt
      ? sub.graceEndsAt
      : sub.status === "ACTIVE"
        ? sub.currentPeriodEnd
        : new Date();
  return prisma.user.update({
    where: { id: sub.tradingAccount.userId },
    data: { accessExpiresAt: end },
  });
}

/**
 * Cron/job: expire users past accessExpiresAt; also finish hosting GRACE past graceEndsAt.
 */
export async function enforceAccessExpiry(now = new Date()) {
  const results: Array<{ userId: string; reason: string }> = [];

  const graceLapsed = await prisma.hostingSubscription.findMany({
    where: {
      status: "GRACE",
      graceEndsAt: { lte: now },
    },
    include: { tradingAccount: { select: { userId: true, id: true } } },
  });
  for (const sub of graceLapsed) {
    const { applyHostingSafeStop } = await import("./hosting-billing.js");
    await applyHostingSafeStop({
      tradingAccountId: sub.tradingAccount.id,
      actorId: sub.tradingAccount.userId,
    });
    results.push({ userId: sub.tradingAccount.userId, reason: "hosting_grace_end" });
  }

  // Only users still marked in the signals group (avoids re-kick/notify spam each cron).
  const expiredInGroup = await prisma.user.findMany({
    where: {
      accessExpiresAt: { lte: now },
      status: { not: "SUSPENDED" },
      telegramInGroup: true,
    },
    select: { id: true },
  });
  for (const user of expiredInGroup) {
    if (results.some((r) => r.userId === user.id)) continue;
    const access = await userAccessEntitled(user.id, now);
    if (access.entitled) continue;
    await revokeAccessOnExpiry({
      userId: user.id,
      reason: access.reason ?? "access_expired",
    });
    results.push({ userId: user.id, reason: access.reason ?? "access_expired" });
  }

  return { enforced: results.length, results };
}
