import { auth } from "@/auth";
import { SETUP_STEPS, type SetupWhere } from "@/content/setup/steps";
import { prisma } from "@metalbasket/db";
import { redirect } from "next/navigation";
import { SetupGuide } from "./guide";

export default async function SetupGuidePage({
  searchParams,
}: {
  searchParams: Promise<{ step?: string; where?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const query = await searchParams;
  const where: SetupWhere = query.where === "vps" || query.where === "metaquotes" ? query.where : "pc";
  const account = await prisma.tradingAccount.findFirst({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
  });
  const progress = account
    ? await prisma.setupProgress.findMany({ where: { userId: session.user.id, tradingAccountId: account.id } })
    : [];
  const doneKeys = progress.map((row) => row.stepKey);
  const currentKey = query.step && SETUP_STEPS.some((step) => step.key === query.step)
    ? query.step
    : (SETUP_STEPS.find((step) => !doneKeys.includes(step.key))?.key ?? SETUP_STEPS[0]?.key ?? "");
  return <SetupGuide steps={SETUP_STEPS} doneKeys={doneKeys} currentKey={currentKey} where={where} />;
}
