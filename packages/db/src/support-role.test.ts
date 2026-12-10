import { afterAll, describe, expect, it } from "vitest";
import { saveAppSetting, saveReferral, saveRiskBound, setKillSwitch } from "./admin.js";
import { prisma } from "./index.js";

describe("support role cannot change gated admin controls", () => {
  let createdSupportId: string | null = null;

  afterAll(async () => {
    if (createdSupportId) {
      await prisma.user.deleteMany({ where: { id: createdSupportId } });
    }
    await prisma.$disconnect();
  });

  it("blocks SUPPORT from kill switch, referral, risk bounds and app settings", async () => {
    let support = await prisma.user.findFirst({ where: { role: "SUPPORT" } });
    if (!support) {
      support = await prisma.user.create({
        data: {
          email: `support-role-${Date.now()}@metalbasket.example`,
          role: "SUPPORT",
          country: "AE",
        },
      });
      createdSupportId = support.id;
    }

    await expect(
      setKillSwitch({
        actorId: support.id,
        actorRole: "SUPPORT",
        active: true,
        reason: "should fail",
      }),
    ).rejects.toThrow(/admin/i);

    await expect(
      saveReferral({
        actorId: support.id,
        actorRole: "SUPPORT",
        referralUrl: "https://www.puprime.com/register?ib=sample",
        ibCode: "SAMPLE",
        disclosureText: "We receive a rebate from PU Prime based on your trading volume.",
        instructionsMarkdown: "Open the link and create a demo account.",
      }),
    ).rejects.toThrow(/admin/i);

    await expect(
      saveRiskBound({
        actorId: support.id,
        actorRole: "SUPPORT",
        param: "MaxBasketRiskPct",
        metal: "XAU",
        min: 0.1,
        max: 0.5,
        defaultValue: 0.25,
        locked: false,
        reason: "should fail",
      }),
    ).rejects.toThrow(/admin/i);

    await expect(
      saveAppSetting({
        actorId: support.id,
        actorRole: "SUPPORT",
        key: "LEASE_HOURS",
        value: 72,
      }),
    ).rejects.toThrow(/admin/i);
  });
});
