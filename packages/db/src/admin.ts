import type { Prisma, Role } from "@prisma/client";
import { HARD_LIMITS } from "@metalbasket/shared";
import { prisma } from "./index.js";

function requireAdmin(role: Role) {
  if (role !== "ADMIN") throw new Error("Only an admin can change this.");
}

export async function setKillSwitch(input: {
  actorId: string;
  actorRole: Role;
  active: boolean;
  reason: string;
}) {
  requireAdmin(input.actorRole);
  const reason = input.reason.trim();
  if (!reason) throw new Error("A reason is required.");
  const before = await prisma.fleetControl.findUnique({ where: { id: "singleton" } });
  const after = await prisma.fleetControl.upsert({
    where: { id: "singleton" },
    create: {
      id: "singleton",
      killSwitchActive: input.active,
      reason,
      setById: input.actorId,
      setAt: new Date(),
    },
    update: {
      killSwitchActive: input.active,
      reason,
      setById: input.actorId,
      setAt: new Date(),
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: "KILL_SWITCH",
      targetType: "FleetControl",
      targetId: "singleton",
      before: { killSwitchActive: before?.killSwitchActive ?? false },
      after: { killSwitchActive: after.killSwitchActive, reason },
    },
  });
  return after;
}

export type ControlEnvelope = {
  serverTime: string;
  lease: { expiresAt: string };
  runState: {
    fleetPaused: boolean;
    accountPaused: boolean;
    metalPaused: { XAU: boolean; XAG: boolean };
  };
  settings: { version: number; doc: { profile: string } };
  command: { id: string; type: string; scope: string; nonce: string } | null;
};

export async function buildControlEnvelope(tradingAccountId: string, now = new Date()): Promise<ControlEnvelope> {
  const [fleet, settings, pending, leaseSetting] = await Promise.all([
    prisma.fleetControl.findUnique({ where: { id: "singleton" } }),
    prisma.settingsDocument.findFirst({
      where: { tradingAccountId },
      orderBy: { version: "desc" },
    }),
    prisma.controlCommand.findFirst({
      where: { tradingAccountId, status: "PENDING", expiresAt: { gt: now } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.appSetting.findUnique({ where: { key: "LEASE_HOURS" } }),
  ]);
  const { tradingAccountBotAllowed } = await import("./access-enforcement.js");
  const botAllowed = await tradingAccountBotAllowed(tradingAccountId, now);
  const hours = typeof leaseSetting?.value === "number" ? leaseSetting.value : 72;
  let command: ControlEnvelope["command"] = null;
  if (pending) {
    await prisma.controlCommand.update({
      where: { id: pending.id },
      data: { status: "DELIVERED" },
    });
    command = { id: pending.id, type: pending.type, scope: pending.scope, nonce: pending.nonce };
  }
  const json = settings?.json;
  const profile =
    json && typeof json === "object" && !Array.isArray(json) && typeof json.profile === "string"
      ? json.profile
      : "both_conservative";
  const pauseAll = command?.type === "PAUSE" && command.scope === "ALL";
  const accessPaused = !botAllowed;
  const leaseExpiresAt = accessPaused
    ? now.toISOString()
    : new Date(now.getTime() + hours * 60 * 60 * 1000).toISOString();
  return {
    serverTime: now.toISOString(),
    lease: { expiresAt: leaseExpiresAt },
    runState: {
      fleetPaused: Boolean(fleet?.killSwitchActive),
      accountPaused: pauseAll || accessPaused,
      metalPaused: {
        XAU: pauseAll || accessPaused || (command?.type === "PAUSE" && command.scope === "XAU"),
        XAG: pauseAll || accessPaused || (command?.type === "PAUSE" && command.scope === "XAG"),
      },
    },
    settings: { version: settings?.version ?? 1, doc: { profile } },
    command,
  };
}

export async function saveRiskBound(input: {
  actorId: string;
  actorRole: Role;
  id?: string;
  tradingAccountId?: string;
  param: string;
  metal: "XAU" | "XAG" | null;
  min: number;
  max: number;
  defaultValue: number;
  locked: boolean;
  reason: string;
}) {
  requireAdmin(input.actorRole);
  const reason = input.reason.trim();
  if (!reason) throw new Error("A reason is required.");
  const hard = HARD_LIMITS[input.param];
  const max = hard === undefined ? input.max : Math.min(input.max, hard);
  const min = Math.min(input.min, max);
  const defaultValue = Math.min(max, Math.max(min, input.defaultValue));
  const data = {
    scope: input.tradingAccountId ? ("ACCOUNT" as const) : ("GLOBAL" as const),
    tradingAccountId: input.tradingAccountId ?? null,
    param: input.param,
    metal: input.metal,
    min,
    max,
    defaultValue,
    locked: input.locked,
    reason,
    updatedById: input.actorId,
  };
  const before = input.id ? await prisma.riskBounds.findUnique({ where: { id: input.id } }) : null;
  const saved = input.id
    ? await prisma.riskBounds.update({ where: { id: input.id }, data })
    : await prisma.riskBounds.create({ data });
  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: "RISK_BOUNDS",
      targetType: "RiskBounds",
      targetId: saved.id,
      before: before ? { min: before.min.toString(), max: before.max.toString(), locked: before.locked } : undefined,
      after: { min: saved.min.toString(), max: saved.max.toString(), locked: saved.locked, reason },
    },
  });
  return saved;
}

const APP_KEYS = new Set([
  "MIN_DEMO_DAYS_BEFORE_LIVE",
  "MAX_ACCOUNTS_PER_USER",
  "LEASE_HOURS",
  "BLOCKED_COUNTRIES",
  "REFERRAL_GATE_ENABLED",
  "PAID_ACCESS_ENABLED",
  "PAID_PRICE_USD",
  "STRIPE_PAYMENT_LINK",
  "USDT_WALLET_ADDRESS",
  "USDT_NETWORK",
  "USDT_WALLET_QR_URL",
  "MAINTENANCE_MODE",
  "HOSTED_PLAN_ENABLED",
]);

export async function saveAppSetting(input: {
  actorId: string;
  actorRole: Role;
  key: string;
  value: Prisma.InputJsonValue;
}) {
  requireAdmin(input.actorRole);
  if (!APP_KEYS.has(input.key)) throw new Error("That setting is not editable here.");
  if (input.key === "HOSTED_PLAN_ENABLED" && input.value === true) {
    throw new Error("The hosted plan stays off.");
  }
  const before = await prisma.appSetting.findUnique({ where: { key: input.key } });
  const saved = await prisma.appSetting.upsert({
    where: { key: input.key },
    create: { key: input.key, value: input.value },
    update: { value: input.value },
  });
  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: "APP_SETTING",
      targetType: "AppSetting",
      targetId: input.key,
      before: before ? { value: before.value ?? undefined } : undefined,
      after: { value: saved.value ?? undefined },
    },
  });
  return saved;
}

const REFERRAL_HOSTS = ["puprime.com", "pu-prime.com", "puprime.partners", "puvip.co", "example.com"];

export async function saveReferral(input: {
  actorId: string;
  actorRole: Role;
  referralUrl: string;
  ibCode: string;
  disclosureText: string;
  instructionsMarkdown: string;
}) {
  requireAdmin(input.actorRole);
  const url = new URL(input.referralUrl);
  if (url.protocol !== "https:") throw new Error("The referral URL must be https.");
  const host = url.hostname.replace(/^www\./, "");
  if (!REFERRAL_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`))) {
    throw new Error("The referral URL must be on an allowed broker domain.");
  }
  if (!input.disclosureText.includes("rebate")) {
    throw new Error("The disclosure must say that we receive a rebate.");
  }
  await prisma.referralConfig.updateMany({ where: { active: true }, data: { active: false } });
  const saved = await prisma.referralConfig.create({
    data: {
      referralUrl: url.toString(),
      ibCode: input.ibCode.trim(),
      disclosureText: input.disclosureText.trim(),
      instructionsMarkdown: input.instructionsMarkdown.trim(),
      active: true,
      updatedById: input.actorId,
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: "REFERRAL_CONFIG",
      targetType: "ReferralConfig",
      targetId: saved.id,
      after: { referralUrl: saved.referralUrl, ibCode: saved.ibCode },
    },
  });
  return saved;
}

export async function suspendUser(input: { actorId: string; actorRole: Role; userId: string; reason: string }) {
  requireAdmin(input.actorRole);
  const reason = input.reason.trim();
  if (!reason) throw new Error("A reason is required.");
  const user = await prisma.user.update({
    where: { id: input.userId },
    data: { status: "SUSPENDED", accessExpiresAt: new Date() },
  });
  await prisma.device.updateMany({
    where: { tradingAccount: { userId: input.userId } },
    data: { status: "REVOKED" },
  });
  const { revokeAccessOnExpiry } = await import("./access-enforcement.js");
  await revokeAccessOnExpiry({
    userId: input.userId,
    reason: `suspended:${reason}`,
    actorId: input.actorId,
    expireAccessAt: new Date(),
  }).catch(() => undefined);
  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: "SUSPEND_USER",
      targetType: "User",
      targetId: user.id,
      after: { status: "SUSPENDED", reason },
    },
  });
}

export async function revokeDevice(input: { actorId: string; actorRole: Role; deviceId: string }) {
  requireAdmin(input.actorRole);
  const device = await prisma.device.update({
    where: { id: input.deviceId },
    data: { status: "REVOKED" },
  });
  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: "REVOKE_DEVICE",
      targetType: "Device",
      targetId: device.id,
      after: { status: "REVOKED" },
    },
  });
}
