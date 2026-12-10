import { afterAll, describe, expect, it } from "vitest";
import { getTradingAccount, listTradingAccounts } from "./access.js";
import { prisma } from "./index.js";

describe("trading account scope", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("hides another user's account from a subscriber", async () => {
    const pending = await prisma.user.findUniqueOrThrow({
      where: { email: "pending@metalbasket.example" },
    });
    const demo = await prisma.user.findUniqueOrThrow({
      where: { email: "demo@metalbasket.example" },
    });
    const own = await listTradingAccounts({ userId: pending.id, role: "USER" });
    expect(own.length).toBeGreaterThan(0);
    expect(own.every((account) => account.userId === pending.id)).toBe(true);
    const foreign = await getTradingAccount(
      { userId: pending.id, role: "USER" },
      (
        await prisma.tradingAccount.findFirstOrThrow({ where: { userId: demo.id } })
      ).id,
    );
    expect(foreign).toBeNull();
  });

  it("lets an admin read every seeded account", async () => {
    const admin = await prisma.user.findUniqueOrThrow({
      where: { email: "admin@metalbasket.example" },
    });
    const accounts = await listTradingAccounts({ userId: admin.id, role: "ADMIN" });
    const owners = new Set(accounts.map((account) => account.userId));
    expect(owners.size).toBeGreaterThan(1);
  });
});
