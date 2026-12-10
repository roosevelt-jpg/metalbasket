import { clampToLayers, isStepUpFresh, settingsLabel, type SettingBound } from "@metalbasket/shared";
import { decryptString } from "@metalbasket/shared/crypto";
import { createHmac, randomBytes } from "node:crypto";
import type { Actor } from "./access.js";
import { getTradingAccount } from "./access.js";
import { prisma } from "./index.js";

type SettingsDoc = {
  profile: string;
  XAU: Record<string, number>;
  XAG: Record<string, number>;
  account: Record<string, number>;
};

export async function saveSettings(actor: Actor, accountId: string, patch: Partial<SettingsDoc>) {
  const account = await getTradingAccount(actor, accountId);
  if (!account) throw new Error("Account not found.");
  const latest = await prisma.settingsDocument.findFirst({
    where: { tradingAccountId: accountId },
    orderBy: { version: "desc" },
  });
  const current = asDoc(latest?.json);
  const next = mergeDoc(current, patch);
  const bounds = await loadBounds(accountId);
  const clamped = clampDoc(next, bounds);
  const version = (latest?.version ?? 0) + 1;
  const device = await prisma.device.findUnique({ where: { tradingAccountId: accountId } });
  const secret = device?.deviceSecretEnc ? decryptString(device.deviceSecretEnc) : "unpaired";
  const signature = createHmac("sha256", secret).update(JSON.stringify(clamped)).digest("hex");
  const created = await prisma.settingsDocument.create({
    data: {
      tradingAccountId: accountId,
      version,
      profile: clamped.profile,
      json: clamped,
      signature,
      createdById: actor.userId,
    },
  });
  return { version: created.version, label: settingsLabel(created.version, null), doc: clamped };
}

export async function applySettingsVersion(accountId: string, version: number) {
  const updated = await prisma.settingsDocument.update({
    where: { tradingAccountId_version: { tradingAccountId: accountId, version } },
    data: { appliedVersion: version, appliedAt: new Date() },
  });
  return { version: updated.version, label: settingsLabel(updated.version, updated.appliedAt?.toISOString() ?? null) };
}

export async function issueCommand(input: {
  actor: Actor;
  accountId: string;
  type: "PAUSE" | "RESUME" | "STOP_BASKET";
  scope: "ALL" | "XAU" | "XAG";
  stepUpAt?: Date | null;
}) {
  const account = await getTradingAccount(input.actor, input.accountId);
  if (!account) throw new Error("Account not found.");
  if (input.type === "STOP_BASKET" && !isStepUpFresh(input.stepUpAt ?? null)) {
    throw new Error("Stop needs a fresh step-up.");
  }
  const command = await prisma.controlCommand.create({
    data: {
      tradingAccountId: input.accountId,
      type: input.type,
      scope: input.scope,
      nonce: randomBytes(16).toString("hex"),
      issuedById: input.actor.userId,
      issuedByRole: input.actor.role,
      expiresAt: new Date(Date.now() + (input.type === "STOP_BASKET" ? 60 : 24 * 60 * 60) * 1000),
    },
  });
  return command;
}

export async function goLiveEligibility(accountId: string, now = new Date()) {
  const account = await prisma.tradingAccount.findUnique({ where: { id: accountId } });
  if (!account) throw new Error("Account not found.");
  const setting = await prisma.appSetting.findUnique({ where: { key: "MIN_DEMO_DAYS_BEFORE_LIVE" } });
  const required = typeof setting?.value === "number" ? setting.value : 14;
  const days = await prisma.dailyStat.findMany({
    where: { tradingAccountId: accountId },
    select: { date: true },
  });
  const distinct = new Set(days.map((day) => day.date.toISOString().slice(0, 10))).size;
  const status = await prisma.accountStatus.findUnique({ where: { tradingAccountId: accountId } });
  const missing: string[] = [];
  if (distinct < required) missing.push(`Demo days ${distinct} of ${required}`);
  if (account.accountType !== "LIVE" || account.referralStatus !== "VERIFIED") missing.push("Live account verified");
  if (status?.guardState === "RECOVERY") missing.push("No open Recovery");
  const eligibleOn = distinct >= required ? null : new Date(now.getTime() + (required - distinct) * 24 * 60 * 60 * 1000);
  return { ok: missing.length === 0, missing, eligibleOn: eligibleOn?.toISOString() ?? null };
}

export async function confirmGoLive(input: { actor: Actor; accountId: string; phrase: string; stepUpAt: Date | null }) {
  const account = await getTradingAccount(input.actor, input.accountId);
  if (!account) throw new Error("Account not found.");
  if (input.phrase !== "I understand I can lose money") throw new Error("Type the confirmation phrase.");
  if (!isStepUpFresh(input.stepUpAt)) throw new Error("Step-up expired.");
  const eligibility = await goLiveEligibility(input.accountId);
  if (!eligibility.ok) throw new Error(eligibility.missing.join(". "));
  return prisma.tradingAccount.update({
    where: { id: input.accountId },
    data: { liveApprovedAt: new Date() },
  });
}

async function loadBounds(accountId: string): Promise<SettingBound[]> {
  const rows = await prisma.riskBounds.findMany({
    where: { OR: [{ scope: "GLOBAL" }, { scope: "ACCOUNT", tradingAccountId: accountId }] },
  });
  const byKey = new Map<string, SettingBound>();
  for (const row of rows) {
    const bound: SettingBound = {
      param: row.param,
      metal: row.metal,
      min: Number(row.min),
      max: Number(row.max),
      defaultValue: Number(row.defaultValue),
      locked: row.locked,
    };
    const key = `${row.param}:${row.metal ?? ""}`;
    if (row.scope === "ACCOUNT" || !byKey.has(key)) byKey.set(key, bound);
  }
  return [...byKey.values()];
}

function clampDoc(doc: SettingsDoc, bounds: SettingBound[]): SettingsDoc {
  const next: SettingsDoc = { profile: doc.profile, XAU: { ...doc.XAU }, XAG: { ...doc.XAG }, account: { ...doc.account } };
  for (const metal of ["XAU", "XAG"] as const) {
    for (const [param, value] of Object.entries(next[metal])) {
      const bound = bounds.find((item) => item.param === param && item.metal === metal);
      next[metal][param] = clampToLayers(value, bound);
    }
  }
  for (const [param, value] of Object.entries(next.account)) {
    const bound = bounds.find((item) => item.param === param && item.metal === null);
    next.account[param] = clampToLayers(value, bound);
  }
  return next;
}

function asDoc(json: unknown): SettingsDoc {
  const value = (json ?? {}) as Partial<SettingsDoc>;
  return {
    profile: typeof value.profile === "string" ? value.profile : "both_conservative",
    XAU: { ...(value.XAU ?? {}) },
    XAG: { ...(value.XAG ?? {}) },
    account: { ...(value.account ?? {}) },
  };
}

function mergeDoc(current: SettingsDoc, patch: Partial<SettingsDoc>): SettingsDoc {
  return {
    profile: patch.profile ?? current.profile,
    XAU: { ...current.XAU, ...(patch.XAU ?? {}) },
    XAG: { ...current.XAG, ...(patch.XAG ?? {}) },
    account: { ...current.account, ...(patch.account ?? {}) },
  };
}
