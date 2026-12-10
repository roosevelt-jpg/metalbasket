import { decryptHostedSecret } from "@metalbasket/shared/kms";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  assertHostedConnectAllowed,
  destroyHostedCredential,
  isHostedPlanEnabled,
  loadHostedEnvelope,
  scheduleOrchestratorJob,
  storeHostedCredential,
  ensureHostedInstance,
} from "./hosted.js";
import { prisma } from "./index.js";

const stamp = Date.now().toString().slice(-8);

describe("hosted credentials and jobs", () => {
  let userId = "";
  let accountId = "";
  let hostId = "";

  beforeAll(async () => {
    process.env.APP_ENCRYPTION_KEY =
      process.env.APP_ENCRYPTION_KEY ??
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const user = await prisma.user.create({
      data: { email: `hosted-${stamp}@metalbasket.example`, role: "USER", country: "AE" },
    });
    userId = user.id;
    const account = await prisma.tradingAccount.create({
      data: {
        userId: user.id,
        broker: "PU_PRIME",
        brokerName: "PU Prime",
        mt5Login: `9${stamp}`.slice(0, 8),
        mt5Server: "PUPrime-Demo",
        accountType: "DEMO",
        currency: "USD",
        accessPath: "PAID",
        plan: "SELF_INSTALL",
      },
    });
    accountId = account.id;
    const host = await prisma.host.create({
      data: {
        name: `host-scaffold-${stamp}`,
        region: "eu-central",
        provider: "scaffold",
        capacity: 4,
        status: "HEALTHY",
      },
    });
    hostId = host.id;
  });

  afterAll(async () => {
    await prisma.orchestratorJob.deleteMany({ where: { hostId } });
    await prisma.hostedInstance.deleteMany({ where: { tradingAccountId: accountId } });
    await prisma.hostedCredential.deleteMany({ where: { tradingAccountId: accountId } });
    await prisma.host.deleteMany({ where: { id: hostId } });
    await prisma.tradingAccount.deleteMany({ where: { id: accountId } });
    await prisma.auditLog.deleteMany({ where: { actorId: userId } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it("keeps HOSTED_PLAN_ENABLED false and refuses connect", async () => {
    expect(await isHostedPlanEnabled()).toBe(false);
    await expect(assertHostedConnectAllowed()).rejects.toThrow(/HOSTED_PLAN_ENABLED=false/);
  });

  it("stores ciphertext-only credentials and only agents can decrypt", async () => {
    const saved = await storeHostedCredential({
      tradingAccountId: accountId,
      password: "SampleHostedPass!99",
      actorId: userId,
      actorRole: "USER",
    });
    expect(saved.ciphertext).not.toContain("SampleHosted");
    expect(saved.wrappedDataKey).not.toContain("SampleHosted");
    expect(saved.destroyedAt).toBeNull();

    const envelope = await loadHostedEnvelope(accountId);
    expect(envelope).toBeTruthy();
    expect(() => decryptHostedSecret(envelope!, "web")).toThrow(/Decrypt denied/);
    expect(decryptHostedSecret(envelope!, "agent")).toBe("SampleHostedPass!99");
  });

  it("schedules a PROVISION job for a fake agent round-trip", async () => {
    const instance = await ensureHostedInstance({ tradingAccountId: accountId, hostId });
    const job = await scheduleOrchestratorJob({
      type: "PROVISION",
      instanceId: instance.id,
      hostId,
      createdById: userId,
    });
    expect(job.status).toBe("PENDING");
    expect(job.type).toBe("PROVISION");
  });

  it("crypto-shreds on destroy", async () => {
    const shredded = await destroyHostedCredential({
      tradingAccountId: accountId,
      actorId: userId,
      actorRole: "USER",
    });
    expect(shredded?.ciphertext).toBe("shredded");
    expect(shredded?.wrappedDataKey).toBe("shredded");
    expect(shredded?.destroyedAt).toBeTruthy();
    expect(await loadHostedEnvelope(accountId)).toBeNull();
  });
});
