import { afterAll, describe, expect, it } from "vitest";
import { buildControlEnvelope, saveAppSetting, setKillSwitch } from "./admin.js";
import { prisma } from "./index.js";

describe("admin kill switch", () => {
  afterAll(async () => {
    const admin = await prisma.user.findUnique({ where: { email: "admin@metalbasket.example" } });
    if (admin) {
      await setKillSwitch({
        actorId: admin.id,
        actorRole: "ADMIN",
        active: false,
        reason: "test cleanup",
      });
    }
    await prisma.$disconnect();
  });

  it("pauses the next heartbeat and writes an audit row, then releases", async () => {
    const admin = await prisma.user.findUniqueOrThrow({ where: { email: "admin@metalbasket.example" } });
    const account = await prisma.tradingAccount.findFirstOrThrow({ where: { mt5Login: "51234567" } });
    await expect(
      setKillSwitch({ actorId: admin.id, actorRole: "SUPPORT", active: true, reason: "not allowed" }),
    ).rejects.toThrow(/admin/);

    await setKillSwitch({
      actorId: admin.id,
      actorRole: "ADMIN",
      active: true,
      reason: "sample drill",
    });
    const paused = await buildControlEnvelope(account.id);
    expect(paused.runState.fleetPaused).toBe(true);
    const audit = await prisma.auditLog.findFirst({
      where: { action: "KILL_SWITCH", actorId: admin.id, targetId: "singleton" },
      orderBy: { createdAt: "desc" },
    });
    expect(audit?.after).toMatchObject({ killSwitchActive: true });

    await setKillSwitch({
      actorId: admin.id,
      actorRole: "ADMIN",
      active: false,
      reason: "sample drill complete",
    });
    const released = await buildControlEnvelope(account.id);
    expect(released.runState.fleetPaused).toBe(false);
  });

  it("refuses to turn the hosted plan on", async () => {
    const admin = await prisma.user.findUniqueOrThrow({ where: { email: "admin@metalbasket.example" } });
    await expect(
      saveAppSetting({
        actorId: admin.id,
        actorRole: "ADMIN",
        key: "HOSTED_PLAN_ENABLED",
        value: true,
      }),
    ).rejects.toThrow(/hosted plan/);
    const setting = await prisma.appSetting.findUniqueOrThrow({ where: { key: "HOSTED_PLAN_ENABLED" } });
    expect(setting.value).toBe(false);
  });
});
