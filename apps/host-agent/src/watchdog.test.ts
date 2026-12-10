import { describe, expect, it } from "vitest";
import type { TerminalHandle } from "./launcher.js";
import { evaluateInstance, nextBackoffMs, recordRestart } from "./watchdog.js";

function handle(partial: Partial<TerminalHandle> = {}): TerminalHandle {
  return {
    instanceId: "i1",
    pid: 1,
    startedAt: Date.now(),
    connected: true,
    heartbeatSeq: 1,
    lastHeartbeatAt: Date.now(),
    memoryMb: 400,
    exiting: false,
    frozen: false,
    kill: async () => undefined,
    ...partial,
  };
}

describe("watchdog", () => {
  it("uses exponential backoff steps", () => {
    expect(nextBackoffMs(0)).toBe(10_000);
    expect(nextBackoffMs(1)).toBe(30_000);
    expect(nextBackoffMs(2)).toBe(120_000);
    expect(nextBackoffMs(9)).toBe(120_000);
  });

  it("restarts on dead process until budget exhausted", () => {
    const first = evaluateInstance({
      handle: null,
      processAlive: false,
      metalLinkHeartbeatAgeMs: 0,
      terminalConnected: false,
      algoTradingAllowed: true,
      memoryMb: 0,
      memoryLimitMb: 1536,
      restartBook: { timestamps: [] },
    });
    expect(first).toEqual({ action: "restart", reason: "process_dead" });

    const now = Date.now();
    const degraded = evaluateInstance({
      handle: null,
      processAlive: false,
      metalLinkHeartbeatAgeMs: 0,
      terminalConnected: false,
      algoTradingAllowed: true,
      memoryMb: 0,
      memoryLimitMb: 1536,
      restartBook: { timestamps: [now - 1000, now - 2000, now - 3000] },
      now,
    });
    expect(degraded.action).toBe("degraded");
  });

  it("never kills an EXITING terminal within the 2-minute grace", () => {
    const decision = evaluateInstance({
      handle: handle({ exiting: true, frozen: true, lastHeartbeatAt: Date.now() - 30_000 }),
      processAlive: true,
      metalLinkHeartbeatAgeMs: 30_000,
      terminalConnected: true,
      algoTradingAllowed: true,
      memoryMb: 400,
      memoryLimitMb: 1536,
      restartBook: { timestamps: [] },
    });
    expect(decision).toEqual({ action: "wait", reason: "exiting_allow_grace" });
  });

  it("records restarts inside a one-hour window", () => {
    const now = 1_000_000;
    const book = recordRestart({ timestamps: [now - 2 * 60 * 60 * 1000] }, now);
    expect(book.timestamps).toEqual([now]);
  });
});
