import { describe, expect, it } from "vitest";
import {
  accountPreset,
  canEnter,
  confidenceShare,
  effectiveMetalPreset,
  goldPreset,
  HARD,
  initContext,
  regimeBlocksNewEntries,
  resolveMetalSymbol,
  silverPreset,
  transition,
  validateMetalVsAccount,
  volatilityRegime,
} from "./core.js";

const market = ["EURUSD", "XAUUSD.s", "XAGUSD.s", "GBPUSD", "GOLD", "SILVER"];

describe("MetalBasket core (both metals)", () => {
  it("loads gold and silver presets under hard limits", () => {
    for (const profile of ["conservative", "balanced", "aggressive", "volatile"] as const) {
      const gold = goldPreset(profile);
      const silver = silverPreset(profile);
      const account = accountPreset(profile);
      expect(gold.MaxBasketRiskPct).toBeLessThanOrEqual(HARD.MaxBasketRiskPct);
      expect(silver.MaxBasketRiskPct).toBeLessThanOrEqual(HARD.MaxBasketRiskPct);
      expect(gold.MaxPositions).toBeLessThanOrEqual(HARD.MaxPositions);
      expect(silver.MaxPositions).toBeLessThanOrEqual(HARD.MaxPositions);
      expect(validateMetalVsAccount(gold, account)).toBeNull();
      expect(validateMetalVsAccount(silver, account)).toBeNull();
    }
    expect(goldPreset("conservative").MaxBasketRiskPct).toBe(0.25);
    expect(silverPreset("conservative").MinSignalScore).toBe(70);
    expect(accountPreset("conservative").MaxConcurrentBaskets).toBe(1);
    expect(goldPreset("volatile").MaxPositions).toBe(1);
    expect(silverPreset("volatile").MinSignalScore).toBe(80);
    expect(goldPreset("volatile").MaxBasketRiskPct).toBeLessThan(goldPreset("conservative").MaxBasketRiskPct);
    expect(silverPreset("volatile").MaxBasketRiskPct).toBeLessThan(silverPreset("conservative").MaxBasketRiskPct);
  });

  it("tightens gold and silver when ATR regime is elevated or extreme", () => {
    expect(volatilityRegime(50)).toBe("NORMAL");
    expect(volatilityRegime(85)).toBe("ELEVATED");
    expect(volatilityRegime(97)).toBe("EXTREME");
    expect(regimeBlocksNewEntries("EXTREME")).toBe(true);
    expect(regimeBlocksNewEntries("QUIET")).toBe(true);
    expect(regimeBlocksNewEntries("NORMAL")).toBe(false);

    const goldHot = effectiveMetalPreset({ baseProfile: "balanced", atrPercentile: 88, gold: true });
    expect(goldHot.tightened).toBe(true);
    expect(goldHot.preset.MaxPositions).toBe(1);
    expect(goldHot.preset.MinSignalScore).toBeGreaterThanOrEqual(75);

    const silverHot = effectiveMetalPreset({ baseProfile: "aggressive", atrPercentile: 90, gold: false });
    expect(silverHot.tightened).toBe(true);
    expect(silverHot.preset.MaxBasketRiskPct).toBeLessThanOrEqual(0.12);
    expect(silverHot.preset.MinSignalScore).toBe(80);

    const calm = effectiveMetalPreset({ baseProfile: "balanced", atrPercentile: 40, gold: true });
    expect(calm.tightened).toBe(false);
    expect(calm.preset.MaxBasketRiskPct).toBe(0.5);
  });

  it("resolves broker suffixes and fails closed on ambiguity", () => {
    expect(
      resolveMetalSymbol({
        preferred: "XAUUSD",
        aliases: ["XAUUSD", "GOLD"],
        metalBase: "XAU",
        available: market,
      }),
    ).toEqual({ symbol: "XAUUSD.s" });

    expect(
      resolveMetalSymbol({
        preferred: "",
        aliases: ["XAGUSD"],
        metalBase: "XAG",
        available: market,
      }),
    ).toEqual({ symbol: "XAGUSD.s" });

    const ambiguous = resolveMetalSymbol({
      preferred: "",
      aliases: [],
      metalBase: "XAU",
      available: ["XAUUSD", "XAUUSD.s", "EURUSD"],
    });
    expect(ambiguous).toHaveProperty("error");
  });

  it("runs independent state machines for gold and silver", () => {
    const now = Date.parse("2026-12-10T12:00:00Z");
    let gold = initContext({
      metal: "XAU",
      enabled: true,
      preferred: "XAUUSD",
      aliases: ["XAUUSD", "GOLD"],
      magic: 920001,
      preset: goldPreset("conservative"),
      available: market,
    });
    let silver = initContext({
      metal: "XAG",
      enabled: true,
      preferred: "XAGUSD",
      aliases: ["XAGUSD", "SILVER"],
      magic: 920002,
      preset: silverPreset("conservative"),
      available: market,
    });
    expect(gold.state).toBe("IDLE");
    expect(silver.state).toBe("IDLE");
    expect(gold.symbol).toBe("XAUUSD.s");
    expect(silver.symbol).toBe("XAGUSD.s");

    const g1 = transition(gold, "ENTERING", now);
    expect(g1.ok).toBe(true);
    if (g1.ok) gold = g1.ctx;
    expect(gold.cycleId).toMatch(/^XAU-20261210-0001$/);
    expect(canEnter(silver, now)).toBeNull();

    const s1 = transition(silver, "ENTERING", now);
    expect(s1.ok).toBe(true);
    if (s1.ok) silver = s1.ctx;

    for (const step of ["MANAGING", "EXITING", "COOLDOWN"] as const) {
      const next = transition(gold, step, now);
      expect(next.ok).toBe(true);
      if (next.ok) gold = next.ctx;
    }
    expect(gold.state).toBe("COOLDOWN");
    expect(transition(gold, "IDLE", now).ok).toBe(false);

    const afterCooldown = transition(gold, "IDLE", now + gold.preset.CooldownSeconds * 1000);
    expect(afterCooldown.ok).toBe(true);

    // Halt on gold does not force silver out of managing exits path
    const halt = transition(gold, "HALTED", now);
    expect(halt.ok).toBe(true);
    expect(silver.state).toBe("ENTERING");
    const silverManage = transition(silver, "MANAGING", now);
    expect(silverManage.ok).toBe(true);
  });

  it("sizes confidence only downward from the basket budget", () => {
    expect(confidenceShare(65, 65)).toBe(0.5);
    expect(confidenceShare(75, 65)).toBe(0.75);
    expect(confidenceShare(85, 65)).toBe(1);
    expect(confidenceShare(100, 70)).toBe(1);
  });
});
