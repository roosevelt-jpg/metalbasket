import { afterAll, describe, expect, it } from "vitest";
import { loadDashboard } from "./dashboard.js";
import { prisma } from "./index.js";

describe("seeded dashboard", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("renders the sample demo telemetry", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "demo@metalbasket.example" } });
    const status = await prisma.accountStatus.findFirstOrThrow({
      where: { tradingAccount: { userId: user.id, mt5Login: "51234567" } },
    });
    const seen = status.lastSeenAt ?? new Date();
    const rows = await loadDashboard({ userId: user.id, role: "USER" }, new Date(seen.getTime() + 10_000));
    const demo = rows.find((row) => row.login === "51234567");
    expect(demo?.sampleData).toBe(true);
    expect(Number(demo?.equity)).toBe(10184.2);
    expect(Number(demo?.dailyPnl)).toBe(42.6);
    expect(demo?.goldState).toBe("MANAGING");
    expect(demo?.silverState).toBe("COOLDOWN");
    expect(demo?.positions[0]?.id).toBe("884421");
    expect(demo?.paired).toBe(true);
    expect(demo?.link).toBe("ONLINE");
    const stale = await loadDashboard({ userId: user.id, role: "USER" }, new Date(seen.getTime() + 2 * 60_000));
    expect(stale.find((row) => row.login === "51234567")?.link).toBe("STALE");
  });

  it("marks the same account offline when the last heartbeat is old", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "demo@metalbasket.example" } });
    const rows = await loadDashboard({ userId: user.id, role: "USER" }, new Date("2027-01-01T00:00:00.000Z"));
    const demo = rows.find((row) => row.login === "51234567");
    expect(demo?.link).toBe("OFFLINE");
    expect(demo?.notice?.grey).toBe(true);
    expect(demo?.notice?.text).toContain("Offline");
  });
});
