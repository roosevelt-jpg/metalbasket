import {
  ensureHostedInstance,
  prisma,
  scheduleOrchestratorJob,
  storeHostedCredential,
} from "@metalbasket/db";
import { createOrchestratorApp } from "@metalbasket/orchestrator";
import { mkdtemp, access, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHostAgent } from "./agent.js";
import { createInjectClient } from "./client.js";
import type { HostAgentConfig } from "./config.js";
import { iniContainsPassword, iniPathForInstance } from "./ini.js";
import { createSimLauncher } from "./launcher.js";

const stamp = Date.now().toString().slice(-8);
const TOKEN = `host-agent-token-${stamp}`;

describe("host-agent lifecycle (sim)", () => {
  let userId = "";
  let accountId = "";
  let hostId = "";
  let hostName = "";
  let instanceId = "";
  let root = "";
  let golden = "";
  let instanceDir = "";

  beforeAll(async () => {
    process.env.APP_ENCRYPTION_KEY =
      process.env.APP_ENCRYPTION_KEY ??
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    process.env.ORCHESTRATOR_AGENT_TOKEN = TOKEN;

    root = await mkdtemp(join(tmpdir(), "mb-host-"));
    golden = join(root, "golden");
    instanceDir = join(root, "instances", `inst-${stamp}`);

    const user = await prisma.user.create({
      data: { email: `hostagent-${stamp}@metalbasket.example`, role: "USER", country: "AE" },
    });
    userId = user.id;
    const account = await prisma.tradingAccount.create({
      data: {
        userId: user.id,
        broker: "PU_PRIME",
        brokerName: "PU Prime",
        mt5Login: `6${stamp}`.slice(0, 8),
        mt5Server: "PUPrime-Demo",
        accountType: "DEMO",
        currency: "USD",
        accessPath: "PAID",
        plan: "SELF_INSTALL",
      },
    });
    accountId = account.id;
    hostName = `sim-host-${stamp}`;
    const host = await prisma.host.create({
      data: {
        name: hostName,
        region: "eu-central",
        provider: "scaffold",
        capacity: 4,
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
    const instance = await ensureHostedInstance({
      tradingAccountId: accountId,
      hostId,
      folderPath: instanceDir,
    });
    instanceId = instance.id;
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
    await rm(root, { recursive: true, force: true });
  });

  it("provisions, restarts, and deprovisions a demo instance without leaking password files", async () => {
    const hosted = await prisma.appSetting.findUniqueOrThrow({ where: { key: "HOSTED_PLAN_ENABLED" } });
    expect(hosted.value).toBe(false);

    const app = createOrchestratorApp();
    const client = createInjectClient({
      inject: (opts) => app.inject(opts),
      hostName,
      token: TOKEN,
    });
    const launcher = createSimLauncher();
    const config: HostAgentConfig = {
      hostName,
      agentToken: TOKEN,
      orchestratorBaseUrl: "inject",
      goldenTemplateDir: golden,
      instancesRoot: join(root, "instances"),
      agentVersion: "0.0.1-test",
      simMode: true,
      iniTtlMs: 120_000,
      memoryLimitMb: 1536,
    };
    const agent = createHostAgent({ config, client, launcher });

    await scheduleOrchestratorJob({
      type: "PROVISION",
      instanceId,
      hostId,
      createdById: userId,
    });
    await agent.tick();

    let instance = await prisma.hostedInstance.findUniqueOrThrow({ where: { id: instanceId } });
    expect(instance.status).toBe("RUNNING");
    await access(join(instanceDir, "GOLDEN_TEMPLATE"));

    // Connected shortly after sim start — sweep deletes ini.
    launcher.markConnected(instanceId);
    await agent.tick();
    const iniPath = iniPathForInstance(instanceDir);
    expect(await iniContainsPassword(iniPath, "SampleHostedPass!99")).toBe(false);

    await scheduleOrchestratorJob({
      type: "RESTART",
      instanceId,
      hostId,
      createdById: userId,
    });
    await agent.tick();
    instance = await prisma.hostedInstance.findUniqueOrThrow({ where: { id: instanceId } });
    expect(instance.status).toBe("RUNNING");
    expect(agent.state.handles.has(instanceId)).toBe(true);

    await scheduleOrchestratorJob({
      type: "DEPROVISION",
      instanceId,
      hostId,
      createdById: userId,
    });
    await agent.tick();
    instance = await prisma.hostedInstance.findUniqueOrThrow({ where: { id: instanceId } });
    expect(instance.status).toBe("STOPPED");
    expect(agent.state.handles.has(instanceId)).toBe(false);
    await expect(access(instanceDir)).rejects.toThrow();

    const jobs = await prisma.orchestratorJob.findMany({
      where: { hostId },
      orderBy: { createdAt: "asc" },
    });
    expect(jobs.map((j) => j.type)).toEqual(["PROVISION", "RESTART", "DEPROVISION"]);
    expect(jobs.every((j) => j.status === "SUCCEEDED")).toBe(true);

    await app.close();
  });
});
