import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  recommendHostCapacity,
  recordBreakGlass,
  rehomeInstancesAfterHostLoss,
} from "./fleet-ops.js";
import { ensureHostedInstance, storeHostedCredential } from "./hosted.js";
import { prisma } from "./index.js";
import { loadHostedEnvelope } from "./hosted.js";
import { decryptHostedSecret } from "@metalbasket/shared/kms";

const stamp = Date.now().toString().slice(-8);

describe("hosted fleet ops hardening", () => {
  let adminId = "";
  let userId = "";
  let accountId = "";
  let failedHostId = "";
  let spareHostId = "";

  beforeAll(async () => {
    process.env.APP_ENCRYPTION_KEY =
      process.env.APP_ENCRYPTION_KEY ??
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const admin = await prisma.user.findUniqueOrThrow({ where: { email: "admin@metalbasket.example" } });
    adminId = admin.id;
    const user = await prisma.user.create({
      data: { email: `fleetops-${stamp}@metalbasket.example`, role: "USER", country: "AE" },
    });
    userId = user.id;
    const account = await prisma.tradingAccount.create({
      data: {
        userId: user.id,
        broker: "PU_PRIME",
        brokerName: "PU Prime",
        mt5Login: `4${stamp}`.slice(0, 8),
        mt5Server: "PUPrime-Demo",
        accountType: "DEMO",
        currency: "USD",
        accessPath: "PAID",
        plan: "SELF_INSTALL",
      },
    });
    accountId = account.id;
    const failed = await prisma.host.create({
      data: {
        name: `failed-${stamp}`,
        region: "eu-central",
        provider: "scaffold",
        capacity: 4,
        status: "HEALTHY",
      },
    });
    failedHostId = failed.id;
    const spare = await prisma.host.create({
      data: {
        name: `spare-${stamp}`,
        region: "eu-central",
        provider: "scaffold",
        capacity: 8,
        status: "HEALTHY",
      },
    });
    spareHostId = spare.id;
    await storeHostedCredential({
      tradingAccountId: accountId,
      password: "SampleHostedPass!99",
      actorId: userId,
      actorRole: "USER",
    });
    await ensureHostedInstance({
      tradingAccountId: accountId,
      hostId: failedHostId,
      folderPath: `D:\\mb\\instances\\${accountId}`,
    });
  });

  afterAll(async () => {
    await prisma.orchestratorJob.deleteMany({
      where: { OR: [{ hostId: failedHostId }, { hostId: spareHostId }] },
    });
    await prisma.hostedInstance.deleteMany({ where: { tradingAccountId: accountId } });
    await prisma.hostedCredential.deleteMany({ where: { tradingAccountId: accountId } });
    await prisma.host.deleteMany({ where: { id: { in: [failedHostId, spareHostId] } } });
    await prisma.tradingAccount.deleteMany({ where: { id: accountId } });
    await prisma.auditLog.deleteMany({ where: { actorId: { in: [userId, adminId] } } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it("recommends capacity from peak CPU/RAM budgets", () => {
    const result = recommendHostCapacity({
      peakCpuPct: 80,
      peakRamPct: 90,
      observedInstances: 40,
    });
    // limited by CPU: 60/80 * 40 = 30 (tighter than 75/90)
    expect(result.capacity).toBe(30);
    expect(result.limitedBy).toBe("cpu");
  });

  it("runs a host-loss drill without touching credential plaintext columns", async () => {
    const before = await loadHostedEnvelope(accountId);
    expect(before).toBeTruthy();
    expect(before!.ciphertext).not.toContain("SampleHostedPass");

    const drill = await rehomeInstancesAfterHostLoss({
      failedHostId,
      targetHostId: spareHostId,
      actorId: adminId,
      actorRole: "ADMIN",
      reason: "sample-host-loss-drill",
    });
    expect(drill.moved).toHaveLength(1);

    const failed = await prisma.host.findUniqueOrThrow({ where: { id: failedHostId } });
    expect(failed.status).toBe("UNHEALTHY");

    const instance = await prisma.hostedInstance.findUniqueOrThrow({
      where: { tradingAccountId: accountId },
    });
    expect(instance.hostId).toBe(spareHostId);
    expect(instance.status).toBe("STARTING");

    const job = await prisma.orchestratorJob.findUniqueOrThrow({ where: { id: drill.moved[0]!.jobId } });
    expect(job.type).toBe("MOVE");
    expect(job.hostId).toBe(spareHostId);

    const after = await loadHostedEnvelope(accountId);
    expect(after?.ciphertext).toBe(before?.ciphertext);
    expect(after?.wrappedDataKey).toBe(before?.wrappedDataKey);
    // Still only agent can decrypt — web identity denied.
    expect(() => decryptHostedSecret(after!, "web")).toThrow(/Decrypt denied/);
    expect(decryptHostedSecret(after!, "agent")).toBe("SampleHostedPass!99");

    const glass = await recordBreakGlass({
      actorId: adminId,
      actorRole: "ADMIN",
      hostId: spareHostId,
      reason: "sample-bastion-check",
      action: "inspect_metrics_only",
    });
    expect(glass.action).toBe("HOST_BREAK_GLASS");
    const afterJson = glass.after as { credentialsRevealed?: boolean; tradingUiOpened?: boolean };
    expect(afterJson.credentialsRevealed).toBe(false);
    expect(afterJson.tradingUiOpened).toBe(false);
  });
});
