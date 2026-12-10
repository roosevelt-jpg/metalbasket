"use server";

import { auth } from "@/auth";
import { confirmGoLive, issueCommand, saveSettings } from "@metalbasket/db";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

async function actor() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  return { userId: session.user.id, role: session.user.role };
}

function num(formData: FormData, key: string): number {
  return Number(formData.get(key));
}

export async function saveRiskSettings(formData: FormData) {
  const user = await actor();
  const accountId = String(formData.get("accountId") ?? "");
  const goldRisk = num(formData, "goldMaxBasketRiskPct");
  const goldPositions = num(formData, "goldMaxPositions");
  const goldScore = num(formData, "goldMinSignalScore");
  const silverRisk = num(formData, "silverMaxBasketRiskPct");
  const silverPositions = num(formData, "silverMaxPositions");
  const silverScore = num(formData, "silverMinSignalScore");
  const daily = num(formData, "dailyLossPct");
  // Backward-compatible: older form used maxBasketRiskPct only.
  const legacyRisk = num(formData, "maxBasketRiskPct");
  const xauRisk = Number.isFinite(goldRisk) ? goldRisk : legacyRisk;
  if (
    !Number.isFinite(xauRisk) ||
    !Number.isFinite(daily) ||
    !Number.isFinite(goldPositions) ||
    !Number.isFinite(goldScore) ||
    !Number.isFinite(silverRisk) ||
    !Number.isFinite(silverPositions) ||
    !Number.isFinite(silverScore)
  ) {
    throw new Error("Enter numbers.");
  }
  await saveSettings(user, accountId, {
    XAU: {
      MaxBasketRiskPct: xauRisk,
      MaxPositions: Math.round(goldPositions),
      MinSignalScore: Math.round(goldScore),
    },
    XAG: {
      MaxBasketRiskPct: silverRisk,
      MaxPositions: Math.round(silverPositions),
      MinSignalScore: Math.round(silverScore),
    },
    account: { AccountDailyLossLimitPct: daily },
  });
  revalidatePath(`/app/accounts/${accountId}/settings`);
}

export async function pauseAccount(formData: FormData) {
  const user = await actor();
  const accountId = String(formData.get("accountId") ?? "");
  const rawScope = String(formData.get("scope") ?? "ALL");
  const scope = rawScope === "XAU" || rawScope === "XAG" ? rawScope : "ALL";
  const type = formData.get("type") === "RESUME" ? "RESUME" : "PAUSE";
  await issueCommand({ actor: user, accountId, type, scope });
  revalidatePath("/app");
}

export async function confirmLive(formData: FormData) {
  const user = await actor();
  await confirmGoLive({
    actor: user,
    accountId: String(formData.get("accountId") ?? ""),
    phrase: String(formData.get("phrase") ?? ""),
    stepUpAt: null,
  });
}
