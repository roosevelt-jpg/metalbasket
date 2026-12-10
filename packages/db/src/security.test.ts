import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "./index.js";

describe("security invariants", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("keeps the hosted plan off and device secrets encrypted", async () => {
    const hosted = await prisma.appSetting.findUniqueOrThrow({ where: { key: "HOSTED_PLAN_ENABLED" } });
    expect(hosted.value).toBe(false);

    const device = await prisma.device.findFirst({
      where: { tradingAccount: { mt5Login: "51234567" } },
    });
    expect(device?.deviceSecretEnc).toBeTruthy();
    expect(device?.deviceSecretEnc?.includes(".")).toBe(true);
    expect(device?.deviceSecretEnc?.startsWith("sample-device")).toBe(false);

    const admin = await prisma.user.findUniqueOrThrow({ where: { email: "admin@metalbasket.example" } });
    expect(admin.totpSecretEnc).toBeTruthy();
    expect(admin.totpSecretEnc?.includes(".")).toBe(true);
  });
});
