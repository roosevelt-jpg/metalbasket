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

export async function saveRiskSettings(formData: FormData) {
  const user = await actor();
  const accountId = String(formData.get("accountId") ?? "");
  const risk = Number(formData.get("maxBasketRiskPct"));
  const daily = Number(formData.get("dailyLossPct"));
  if (!Number.isFinite(risk) || !Number.isFinite(daily)) throw new Error("Enter numbers.");
  await saveSettings(user, accountId, {
    XAU: { MaxBasketRiskPct: risk },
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
