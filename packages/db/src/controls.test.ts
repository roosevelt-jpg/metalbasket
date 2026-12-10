import { settingsLabel } from "@metalbasket/shared";
import { afterAll, describe, expect, it } from "vitest";
import { applySettingsVersion, goLiveEligibility, issueCommand, saveSettings } from "./controls.js";
import { prisma } from "./index.js";

describe("settings apply on the sample account", () => {
  let accountId = "";
  let userId = "";

  afterAll(async () => {
    if (accountId) {
      await prisma.settingsDocument.deleteMany({ where: { tradingAccountId: accountId, version: { gt: 1 } } });
      await prisma.controlCommand.deleteMany({ where: { tradingAccountId: accountId, issuedById: userId } });
    }
    await prisma.$disconnect();
  });

  it("saves a new version and shows applied after the EA acknowledges it", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "demo@metalbasket.example" } });
    const account = await prisma.tradingAccount.findFirstOrThrow({ where: { userId: user.id, mt5Login: "51234567" } });
    accountId = account.id;
    userId = user.id;
    const actor = { userId: user.id, role: "USER" as const };
    const saved = await saveSettings(actor, account.id, { XAU: { MaxBasketRiskPct: 0.3 } });
    expect(saved.version).toBeGreaterThan(1);
    expect(saved.doc.XAU.MaxBasketRiskPct).toBe(0.3);
    expect(saved.label).toBe(settingsLabel(saved.version, null));
    const applied = await applySettingsVersion(account.id, saved.version);
    expect(applied.label).toBe(`Applied version ${saved.version}`);
    const row = await prisma.settingsDocument.findUniqueOrThrow({
      where: { tradingAccountId_version: { tradingAccountId: account.id, version: saved.version } },
    });
    expect(row.appliedAt).not.toBeNull();
  });

  it("clamps a value above the admin maximum", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "demo@metalbasket.example" } });
    const account = await prisma.tradingAccount.findFirstOrThrow({ where: { userId: user.id, mt5Login: "51234567" } });
    const saved = await saveSettings({ userId: user.id, role: "USER" }, account.id, { XAU: { MaxBasketRiskPct: 0.9 } });
    expect(saved.doc.XAU.MaxBasketRiskPct).toBe(0.5);
  });

  it("refuses a remote stop without a fresh step-up", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "demo@metalbasket.example" } });
    const account = await prisma.tradingAccount.findFirstOrThrow({ where: { userId: user.id, mt5Login: "51234567" } });
    await expect(
      issueCommand({ actor: { userId: user.id, role: "USER" }, accountId: account.id, type: "STOP_BASKET", scope: "ALL", stepUpAt: null }),
    ).rejects.toThrow(/step-up/);
    const pause = await issueCommand({
      actor: { userId: user.id, role: "USER" },
      accountId: account.id,
      type: "PAUSE",
      scope: "ALL",
    });
    expect(pause.status).toBe("PENDING");
  });

  it("keeps the sample demo account from going live", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "demo@metalbasket.example" } });
    const account = await prisma.tradingAccount.findFirstOrThrow({ where: { userId: user.id, mt5Login: "51234567" } });
    const eligibility = await goLiveEligibility(account.id);
    expect(eligibility.ok).toBe(false);
    expect(eligibility.missing.join(" ")).toContain("Live account verified");
  });
});
