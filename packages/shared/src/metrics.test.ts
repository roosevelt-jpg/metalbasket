import { describe, expect, it } from "vitest";
import { settingsLabel, summarize, timeWeightedReturn } from "./metrics.js";

const baskets = [
  basket(10, "2026-12-01T10:00:00.000Z", "2026-12-01T10:20:00.000Z"),
  basket(-5, "2026-12-02T10:00:00.000Z", "2026-12-02T10:10:00.000Z"),
  basket(5, "2026-12-03T10:00:00.000Z", "2026-12-03T10:30:00.000Z"),
];

describe("summarize", () => {
  it("computes net P&L, win rate and profit factor from a fixed fixture", () => {
    const summary = summarize(baskets, [
      { date: "2026-12-01", startEquity: 10000, endEquity: 10100, netDeposits: 0 },
      { date: "2026-12-02", startEquity: 10100, endEquity: 10050, netDeposits: 0 },
    ]);
    expect(summary.netPnl).toBe(10);
    expect(summary.winRate).toBeCloseTo(2 / 3);
    expect(summary.profitFactor).toBe(3);
    expect(summary.expectancyR).toBeCloseTo((10 / 25 + -5 / 25 + 5 / 25) / 3);
    expect(summary.smallSample).toBe(true);
    expect(summary.sharpe).toBeNull();
    expect(summary.maxConsecutiveWins).toBe(1);
  });

  it("ignores deposits in the time-weighted return", () => {
    const value = timeWeightedReturn([
      { date: "2026-12-01", startEquity: 10000, endEquity: 11000, netDeposits: 1000 },
    ]);
    expect(value).toBeCloseTo(0);
  });

  it("labels a saved setting until the EA applies it", () => {
    expect(settingsLabel(8, null)).toBe("Saved as version 8. Applies when the gold basket is flat.");
    expect(settingsLabel(8, "2026-12-10T12:00:00.000Z")).toBe("Applied version 8");
  });
});

function basket(netPnl: number, openedAt: string, closedAt: string) {
  return {
    netPnl,
    initialRisk: 25,
    openedAt,
    closedAt,
    exitReason: netPnl > 0 ? "TARGET" : "STOP",
    signalScore: 72,
    metal: "XAU" as const,
    direction: "BUY",
  };
}
