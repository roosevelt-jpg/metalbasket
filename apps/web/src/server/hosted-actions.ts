"use server";

import { auth } from "@/auth";
import {
  chooseRunPlan,
  disconnectHostedAccount,
  isHostedPlanEnabled,
} from "@metalbasket/db";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function selectRunPlanAction(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const accountId = String(formData.get("accountId") ?? "");
  const plan = String(formData.get("plan") ?? "");
  if (plan !== "SELF_INSTALL" && plan !== "HOSTED") {
    redirect(`/app/accounts/${accountId}/hosted`);
  }
  try {
    await chooseRunPlan({
      tradingAccountId: accountId,
      userId: session.user.id,
      plan,
    });
  } catch {
    // Hosted choice is refused while the flag is off — stay on the page.
  }
  revalidatePath(`/app/accounts/${accountId}`);
  revalidatePath(`/app/accounts/${accountId}/hosted`);
  redirect(`/app/accounts/${accountId}/hosted`);
}

/** Connect with an MT5 password is intentionally not exposed while the flag is off. */
export async function connectHostedBlockedAction(formData: FormData) {
  const accountId = String(formData.get("accountId") ?? "");
  const enabled = await isHostedPlanEnabled();
  if (!enabled) {
    redirect(accountId ? `/app/accounts/${accountId}/hosted` : "/app/accounts");
  }
  redirect(accountId ? `/app/accounts/${accountId}/hosted` : "/app/accounts");
}

export async function disconnectHostedAction(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const accountId = String(formData.get("accountId") ?? "");
  const openPositions = String(formData.get("openPositions") ?? "WAIT_UNTIL_FLAT");
  if (openPositions !== "WAIT_UNTIL_FLAT" && openPositions !== "CLOSE_NOW") {
    redirect(`/app/accounts/${accountId}?tab=device`);
  }
  try {
    await disconnectHostedAccount({
      tradingAccountId: accountId,
      userId: session.user.id,
      actorRole: session.user.role,
      openPositions,
    });
  } catch {
    /* stay on device tab */
  }
  revalidatePath(`/app/accounts/${accountId}`);
  revalidatePath(`/app/accounts/${accountId}/hosted`);
  redirect(`/app/accounts/${accountId}?tab=device`);
}
