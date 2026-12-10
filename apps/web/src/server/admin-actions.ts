"use server";

import { auth } from "@/auth";
import {
  decideVerification,
  importIbCsv,
  issueCommand,
  prisma,
  revokeDevice,
  saveAppSetting,
  saveReferral,
  saveRiskBound,
  setKillSwitch,
  suspendUser,
} from "@metalbasket/db";
import type { Role } from "@metalbasket/db";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (session.user.role !== "ADMIN" || !session.user.twoFactorVerified) {
    throw new Error("Admin step-up is required.");
  }
  return session.user;
}

export async function approveAccount(formData: FormData) {
  const admin = await requireAdmin();
  const accountId = String(formData.get("accountId") ?? "");
  const decision = formData.get("decision") === "reject" ? "reject" : "approve";
  const reason = String(formData.get("reason") ?? "");
  await decideVerification({
    accountId,
    actorId: admin.id,
    actorRole: admin.role,
    decision,
    reason,
  });
  revalidatePath("/admin/verifications");
}

export async function uploadIbCsv(formData: FormData) {
  const admin = await requireAdmin();
  const file = formData.get("file");
  const loginColumn = String(formData.get("loginColumn") ?? "login");
  const serverColumn = String(formData.get("serverColumn") ?? "");
  if (!(file instanceof File)) throw new Error("Choose a CSV file.");
  if (file.size > 5 * 1024 * 1024) throw new Error("CSV files are limited to 5 MB.");
  const csv = await file.text();
  await importIbCsv({
    actorId: admin.id,
    fileName: file.name || "upload.csv",
    csv,
    loginColumn,
    serverColumn: serverColumn || undefined,
  });
  revalidatePath("/admin/ib-imports");
}

export async function toggleKillSwitch(formData: FormData) {
  const admin = await requireAdmin();
  await setKillSwitch({
    actorId: admin.id,
    actorRole: admin.role as Role,
    active: formData.get("active") === "true",
    reason: String(formData.get("reason") ?? ""),
  });
  revalidatePath("/admin");
}

export async function updateRiskBound(formData: FormData) {
  const admin = await requireAdmin();
  const metal = formData.get("metal");
  await saveRiskBound({
    actorId: admin.id,
    actorRole: admin.role as Role,
    id: String(formData.get("id") ?? "") || undefined,
    tradingAccountId: String(formData.get("tradingAccountId") ?? "") || undefined,
    param: String(formData.get("param") ?? ""),
    metal: metal === "XAU" || metal === "XAG" ? metal : null,
    min: Number(formData.get("min")),
    max: Number(formData.get("max")),
    defaultValue: Number(formData.get("defaultValue")),
    locked: formData.get("locked") === "on",
    reason: String(formData.get("reason") ?? ""),
  });
  revalidatePath("/admin/settings");
}

export async function updateAppSetting(formData: FormData) {
  const admin = await requireAdmin();
  const key = String(formData.get("key") ?? "");
  const raw = String(formData.get("value") ?? "");
  const value = raw === "true" ? true : raw === "false" ? false : Number.isFinite(Number(raw)) && raw !== "" ? Number(raw) : raw;
  await saveAppSetting({
    actorId: admin.id,
    actorRole: admin.role as Role,
    key,
    value: key === "BLOCKED_COUNTRIES" ? raw.split(",").map((item) => item.trim()).filter(Boolean) : value,
  });
  revalidatePath("/admin/settings");
}

export async function updateReferral(formData: FormData) {
  const admin = await requireAdmin();
  await saveReferral({
    actorId: admin.id,
    actorRole: admin.role as Role,
    referralUrl: String(formData.get("referralUrl") ?? ""),
    ibCode: String(formData.get("ibCode") ?? ""),
    disclosureText: String(formData.get("disclosureText") ?? ""),
    instructionsMarkdown: String(formData.get("instructionsMarkdown") ?? ""),
  });
  revalidatePath("/admin/referral");
}

export async function suspendAccountUser(formData: FormData) {
  const admin = await requireAdmin();
  await suspendUser({
    actorId: admin.id,
    actorRole: admin.role as Role,
    userId: String(formData.get("userId") ?? ""),
    reason: String(formData.get("reason") ?? ""),
  });
  revalidatePath("/admin/users");
}

export async function pauseFleetAccount(formData: FormData) {
  const admin = await requireAdmin();
  const accountId = String(formData.get("accountId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!reason) throw new Error("A reason is required.");
  await issueCommand({
    actor: { userId: admin.id, role: admin.role as Role },
    accountId,
    type: "PAUSE",
    scope: "ALL",
  });
  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      actorRole: admin.role as Role,
      action: "PAUSE_ACCOUNT",
      targetType: "TradingAccount",
      targetId: accountId,
      after: { reason },
    },
  });
  revalidatePath("/admin/fleet");
}

export async function revokePairedDevice(formData: FormData) {
  const admin = await requireAdmin();
  await revokeDevice({
    actorId: admin.id,
    actorRole: admin.role as Role,
    deviceId: String(formData.get("deviceId") ?? ""),
  });
  revalidatePath("/admin/accounts");
}
