"use server";

import { auth } from "@/auth";
import { prisma } from "@metalbasket/db";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function completeSetupStep(stepKey: string) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const account = await prisma.tradingAccount.findFirst({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
  });
  if (!account) return { error: "Submit an MT5 account before saving setup progress." };
  await prisma.setupProgress.upsert({
    where: {
      userId_tradingAccountId_stepKey: {
        userId: session.user.id,
        tradingAccountId: account.id,
        stepKey,
      },
    },
    create: {
      userId: session.user.id,
      tradingAccountId: account.id,
      stepKey,
      method: "MANUAL",
    },
    update: { completedAt: new Date(), method: "MANUAL" },
  });
  revalidatePath("/app/setup/guide");
  return {};
}

export async function requestSetupEmail(stepKey: string) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const url = `${process.env.NEXT_PUBLIC_APP_URL ?? "http://127.0.0.1:3000"}/app/setup/guide?step=${stepKey}`;
  console.info(`Setup guide link for ${session.user.email}: ${url}`);
  await prisma.auditLog.create({
    data: {
      actorId: session.user.id,
      actorRole: session.user.role,
      action: "SETUP_GUIDE_EMAIL",
      targetType: "SetupStep",
      targetId: stepKey,
      after: { url },
    },
  });
  return { logged: true };
}
