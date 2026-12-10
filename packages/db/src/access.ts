import type { Prisma, Role } from "@prisma/client";
import { prisma } from "./index.js";

export type Actor = {
  userId: string;
  role: Role;
};

export function isStaff(role: Role): boolean {
  return role === "ADMIN" || role === "SUPPORT";
}

export function tradingAccountScope(actor: Actor): Prisma.TradingAccountWhereInput {
  if (isStaff(actor.role)) return {};
  return { userId: actor.userId };
}

export async function listTradingAccounts(actor: Actor) {
  return prisma.tradingAccount.findMany({
    where: tradingAccountScope(actor),
    orderBy: { createdAt: "asc" },
  });
}

export async function getTradingAccount(actor: Actor, id: string) {
  return prisma.tradingAccount.findFirst({
    where: { id, ...tradingAccountScope(actor) },
  });
}
