import { auth } from "@/auth";
import { prisma } from "@metalbasket/db";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return new Response("Sign in required", { status: 401 });
  const accounts = await prisma.tradingAccount.findMany({ where: { userId: session.user.id }, select: { id: true } });
  const baskets = await prisma.basket.findMany({
    where: { tradingAccountId: { in: accounts.map((account) => account.id) }, closedAt: { not: null } },
    orderBy: { closedAt: "desc" },
    take: 500,
  });
  const lines = ["closedAt,metal,direction,exitReason,netPnl,sampleData"];
  for (const basket of baskets) {
    lines.push(
      [basket.closedAt?.toISOString() ?? "", basket.metal, basket.direction, basket.exitReason ?? "", basket.netPnl?.toString() ?? "", String(basket.sampleData)].join(","),
    );
  }
  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8" },
  });
}
