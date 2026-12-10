import {
  ensureHostedInstance,
  prisma,
  scheduleOrchestratorJob,
  storeHostedCredential,
} from "@metalbasket/db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createOrchestratorApp } from "./app.js";
import { runFakeAgentOnce } from "./fake-agent.js";

const stamp = Date.now().toString().slice(-8);
const TOKEN = `scaffold-agent-token-${stamp}`;

describe("fake agent job round-trip", () => {
  let userId = "";
  let accountId = "";
  let hostId = "";
  let hostName = "";

  beforeAll(async () => {
    process.env.APP_ENCRYPTION_KEY =
      process.env.APP_ENCRYPTION_KEY ??
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    process.env.ORCHESTRATOR_AGENT_TOKEN = TOKEN;

    const user = await prisma.user.create({
      data: { email: `orch-${stamp}@metalbasket.example`, role: "USER", country: "AE" },
    });
    userId = user.id;
    const account = await prisma.tradingAccount.create({
      data: {
        userId: user.id,
        broker: "PU_PRIME",
        brokerName: "PU Prime",
        mt5Login: `7${stamp}`.slice(0, 8),
        mt5Server: "PUPrime-Demo",
        accountType: "DEMO",
        currency: "USD",
        accessPath: "PAID",
        plan: "SELF_INSTALL",
      },
    });
    accountId = account.id;
    hostName = `fake-host-${stamp}`;
    const host = await prisma.host.create({
      data: {
        name: hostName,
        region: "eu-central",
        provider: "scaffold",
        capacity: 2,
        status: "HEALTHY",
      },
    });
    hostId = host.id;

    await storeHostedCredential({
      tradingAccountId: accountId,
      password: "SampleHostedPass!99",
      actorId: userId,
      actorRole: "USER",
    });
    const instance = await ensureHostedInstance({ tradingAccountId: accountId, hostId });
    await scheduleOrchestratorJob({
      type: "PROVISION",
      instanceId: instance.id,
      hostId,
      createdById: userId,
    });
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

  it("pulls a job, unwraps locally, never sees plaintext on the wire, marks RUNNING", async () => {
    const hosted = await prisma.appSetting.findUniqueOrThrow({ where: { key: "HOSTED_PLAN_ENABLED" } });
    expect(hosted.value).toBe(false);

    const app = createOrchestratorApp();
    const result = await runFakeAgentOnce({ app, hostName, token: TOKEN });
    expect(result.jobId).toBeTruthy();
    expect(result.decrypted).toBe(true);
    expect(result.plaintextPresentInResponse).toBe(false);

    const job = await prisma.orchestratorJob.findUniqueOrThrow({ where: { id: result.jobId! } });
    expect(job.status).toBe("SUCCEEDED");

    const instance = await prisma.hostedInstance.findUniqueOrThrow({
      where: { tradingAccountId: accountId },
    });
    expect(instance.status).toBe("RUNNING");

    const cred = await prisma.hostedCredential.findUniqueOrThrow({
      where: { tradingAccountId: accountId },
    });
    expect(cred.lastUsedAt).toBeTruthy();
    expect(cred.ciphertext).not.toContain("SampleHosted");

    await app.close();
  });
});
