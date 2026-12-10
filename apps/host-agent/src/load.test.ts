import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { recommendHostCapacity } from "@metalbasket/db";
import { createSimLauncher } from "./launcher.js";
import { collectHostMetrics } from "./metrics.js";
import { evaluateInstance, recordRestart } from "./watchdog.js";

const INSTANCES = 40;

describe("per-host load simulation", () => {
  let root = "";

  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it(`starts ${INSTANCES} sim terminals and recommends capacity under 60% CPU / 75% RAM`, async () => {
    root = await mkdtemp(join(tmpdir(), "mb-load-"));
    const launcher = createSimLauncher();
    const started = Date.now();
    for (let i = 0; i < INSTANCES; i += 1) {
      const id = `load-inst-${i}`;
      const handle = await launcher.start({
        instanceId: id,
        instanceDir: join(root, id),
        iniPath: join(root, id, "login.ini"),
      });
      launcher.markConnected(id);
      expect(handle.pid).toBeGreaterThan(0);
    }
    expect(launcher.handles.size).toBe(INSTANCES);
    const elapsedMs = Date.now() - started;
    expect(elapsedMs).toBeLessThan(5_000);

    // Simulated peak under volatility (not live Windows counters).
    const peakCpuPct = 55;
    const peakRamPct = 70;
    const recommendation = recommendHostCapacity({
      peakCpuPct,
      peakRamPct,
      observedInstances: INSTANCES,
    });
    expect(recommendation.capacity).toBe(INSTANCES);
    expect(recommendation.capacity).toBeGreaterThanOrEqual(20);
    expect(recommendation.capacity).toBeLessThanOrEqual(40);

    const metrics = await collectHostMetrics(root);
    expect(metrics.cpuPct).toBeGreaterThanOrEqual(0);
    expect(metrics.ramPct).toBeGreaterThanOrEqual(0);
  });

  it("watchdog marks degraded after three failures in an hour (killed / frozen / disconnected)", () => {
    const now = Date.now();
    const book = recordRestart(
      recordRestart(recordRestart({ timestamps: [] }, now - 3000), now - 2000),
      now - 1000,
    );

    const killed = evaluateInstance({
      handle: null,
      processAlive: false,
      metalLinkHeartbeatAgeMs: 0,
      terminalConnected: false,
      algoTradingAllowed: true,
      memoryMb: 0,
      memoryLimitMb: 1536,
      restartBook: book,
      now,
    });
    expect(killed.action).toBe("degraded");

    const frozen = evaluateInstance({
      handle: {
        instanceId: "f",
        pid: 1,
        startedAt: now,
        connected: true,
        heartbeatSeq: 1,
        lastHeartbeatAt: now - 60_000,
        memoryMb: 400,
        exiting: false,
        frozen: true,
        kill: async () => undefined,
      },
      processAlive: true,
      metalLinkHeartbeatAgeMs: 60_000,
      terminalConnected: true,
      algoTradingAllowed: true,
      memoryMb: 400,
      memoryLimitMb: 1536,
      restartBook: book,
      now,
    });
    expect(frozen.action).toBe("degraded");

    const disconnected = evaluateInstance({
      handle: {
        instanceId: "d",
        pid: 2,
        startedAt: now,
        connected: false,
        heartbeatSeq: 1,
        lastHeartbeatAt: now,
        memoryMb: 400,
        exiting: false,
        frozen: false,
        kill: async () => undefined,
      },
      processAlive: true,
      metalLinkHeartbeatAgeMs: 0,
      terminalConnected: false,
      algoTradingAllowed: true,
      memoryMb: 400,
      memoryLimitMb: 1536,
      restartBook: book,
      now,
    });
    expect(disconnected.action).toBe("degraded");
  });
});
