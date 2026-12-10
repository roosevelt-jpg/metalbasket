/** TypeScript mirror of session 10 MetalBasket core (presets, resolver, state machine). */

export type Metal = "XAU" | "XAG";
export type MetalState =
  | "INIT"
  | "IDLE"
  | "ENTERING"
  | "MANAGING"
  | "EXITING"
  | "COOLDOWN"
  | "DAILY_LOCK"
  | "RECOVERY"
  | "HALTED";

export const HARD = {
  MaxBasketRiskPct: 1.0,
  AccountDailyLossLimitPct: 5.0,
  AccountMaxPeakDrawdownPct: 10.0,
  MaxCombinedOpenRiskPct: 2.0,
  MaxPositions: 5,
  MaxCombinedNotionalPct: 1000,
} as const;

export type MetalPreset = {
  MaxPositions: number;
  MaxBasketRiskPct: number;
  BasketTargetPct: number;
  DailyLossLimitPct: number;
  DailyProfitTargetPct: number;
  CooldownSeconds: number;
  MaxCyclesPerDay: number;
  StopATRMultiplier: number;
  MinEntrySpacingATR: number;
  MaxSpreadATRRatio: number;
  MaxSpreadPrice: number;
  MaxTotalLots: number;
  MinSignalScore: number;
};

export type AccountPreset = {
  AccountDailyLossLimitPct: number;
  AccountDailyProfitTargetPct: number;
  AccountMaxPeakDrawdownPct: number;
  MaxCombinedOpenRiskPct: number;
  MaxCombinedNotionalPct: number;
  MaxConcurrentBaskets: number;
  MinMarginLevelPct: number;
  MaxMarginUsagePct: number;
};

export type MetalContext = {
  metal: Metal;
  enabled: boolean;
  symbol: string;
  magic: number;
  state: MetalState;
  blockReason: string;
  paused: boolean;
  cycleId: string;
  cyclesToday: number;
  cooldownUntil: number;
  preset: MetalPreset;
};

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n));
}

export function clampMetalPreset(p: MetalPreset, gold: boolean): MetalPreset {
  return {
    ...p,
    MaxPositions: clamp(p.MaxPositions, 1, HARD.MaxPositions),
    MaxBasketRiskPct: clamp(p.MaxBasketRiskPct, 0.05, HARD.MaxBasketRiskPct),
    BasketTargetPct: clamp(p.BasketTargetPct, 0.05, HARD.MaxBasketRiskPct),
    DailyLossLimitPct: clamp(p.DailyLossLimitPct, 0.1, HARD.AccountDailyLossLimitPct),
    DailyProfitTargetPct: clamp(p.DailyProfitTargetPct, 0.1, HARD.AccountDailyLossLimitPct),
    CooldownSeconds: clamp(p.CooldownSeconds, 0, 3600),
    MaxCyclesPerDay: clamp(p.MaxCyclesPerDay, 1, 50),
    MaxTotalLots: clamp(p.MaxTotalLots, 0.01, gold ? 1 : 0.5),
    MinSignalScore: clamp(p.MinSignalScore, 0, 100),
  };
}

export function goldPreset(profile: string): MetalPreset {
  const table: Record<string, MetalPreset> = {
    conservative: {
      MaxPositions: 2, MaxBasketRiskPct: 0.25, BasketTargetPct: 0.15, DailyLossLimitPct: 1,
      DailyProfitTargetPct: 0.5, CooldownSeconds: 120, MaxCyclesPerDay: 5, StopATRMultiplier: 2,
      MinEntrySpacingATR: 0.15, MaxSpreadATRRatio: 0.1, MaxSpreadPrice: 0.5, MaxTotalLots: 0.1, MinSignalScore: 65,
    },
    balanced: {
      MaxPositions: 3, MaxBasketRiskPct: 0.5, BasketTargetPct: 0.25, DailyLossLimitPct: 1.5,
      DailyProfitTargetPct: 0.75, CooldownSeconds: 60, MaxCyclesPerDay: 10, StopATRMultiplier: 2,
      MinEntrySpacingATR: 0.15, MaxSpreadATRRatio: 0.1, MaxSpreadPrice: 0.5, MaxTotalLots: 0.1, MinSignalScore: 65,
    },
    aggressive: {
      MaxPositions: 5, MaxBasketRiskPct: 1, BasketTargetPct: 0.5, DailyLossLimitPct: 2,
      DailyProfitTargetPct: 1, CooldownSeconds: 30, MaxCyclesPerDay: 15, StopATRMultiplier: 2,
      MinEntrySpacingATR: 0.15, MaxSpreadATRRatio: 0.1, MaxSpreadPrice: 0.5, MaxTotalLots: 0.1, MinSignalScore: 60,
    },
    // Gold also spikes — tighter than conservative for elevated ATR regimes / Profile=volatile.
    volatile: {
      MaxPositions: 1, MaxBasketRiskPct: 0.15, BasketTargetPct: 0.1, DailyLossLimitPct: 0.75,
      DailyProfitTargetPct: 0.35, CooldownSeconds: 180, MaxCyclesPerDay: 3, StopATRMultiplier: 2.5,
      MinEntrySpacingATR: 0.25, MaxSpreadATRRatio: 0.08, MaxSpreadPrice: 0.5, MaxTotalLots: 0.05, MinSignalScore: 75,
    },
  };
  return clampMetalPreset(table[profile] ?? table.conservative, true);
}

export function silverPreset(profile: string): MetalPreset {
  const table: Record<string, MetalPreset> = {
    conservative: {
      MaxPositions: 2, MaxBasketRiskPct: 0.2, BasketTargetPct: 0.12, DailyLossLimitPct: 0.75,
      DailyProfitTargetPct: 0.4, CooldownSeconds: 180, MaxCyclesPerDay: 4, StopATRMultiplier: 2.5,
      MinEntrySpacingATR: 0.2, MaxSpreadATRRatio: 0.12, MaxSpreadPrice: 0.04, MaxTotalLots: 0.05, MinSignalScore: 70,
    },
    balanced: {
      MaxPositions: 3, MaxBasketRiskPct: 0.4, BasketTargetPct: 0.2, DailyLossLimitPct: 1.25,
      DailyProfitTargetPct: 0.6, CooldownSeconds: 90, MaxCyclesPerDay: 8, StopATRMultiplier: 2.5,
      MinEntrySpacingATR: 0.2, MaxSpreadATRRatio: 0.12, MaxSpreadPrice: 0.04, MaxTotalLots: 0.05, MinSignalScore: 70,
    },
    aggressive: {
      MaxPositions: 4, MaxBasketRiskPct: 0.75, BasketTargetPct: 0.4, DailyLossLimitPct: 1.75,
      DailyProfitTargetPct: 0.8, CooldownSeconds: 45, MaxCyclesPerDay: 12, StopATRMultiplier: 2.5,
      MinEntrySpacingATR: 0.2, MaxSpreadATRRatio: 0.12, MaxSpreadPrice: 0.04, MaxTotalLots: 0.05, MinSignalScore: 65,
    },
    volatile: {
      MaxPositions: 1, MaxBasketRiskPct: 0.12, BasketTargetPct: 0.08, DailyLossLimitPct: 0.5,
      DailyProfitTargetPct: 0.25, CooldownSeconds: 240, MaxCyclesPerDay: 2, StopATRMultiplier: 3,
      MinEntrySpacingATR: 0.3, MaxSpreadATRRatio: 0.1, MaxSpreadPrice: 0.04, MaxTotalLots: 0.02, MinSignalScore: 80,
    },
  };
  return clampMetalPreset(table[profile] ?? table.conservative, false);
}

export function accountPreset(profile: string): AccountPreset {
  const table: Record<string, AccountPreset> = {
    conservative: {
      AccountDailyLossLimitPct: 1.5, AccountDailyProfitTargetPct: 0.75, AccountMaxPeakDrawdownPct: 4,
      MaxCombinedOpenRiskPct: 0.4, MaxCombinedNotionalPct: 200, MaxConcurrentBaskets: 1,
      MinMarginLevelPct: 300, MaxMarginUsagePct: 15,
    },
    balanced: {
      AccountDailyLossLimitPct: 2.5, AccountDailyProfitTargetPct: 1.25, AccountMaxPeakDrawdownPct: 5,
      MaxCombinedOpenRiskPct: 0.8, MaxCombinedNotionalPct: 400, MaxConcurrentBaskets: 2,
      MinMarginLevelPct: 300, MaxMarginUsagePct: 20,
    },
    aggressive: {
      AccountDailyLossLimitPct: 3.5, AccountDailyProfitTargetPct: 1.75, AccountMaxPeakDrawdownPct: 6,
      MaxCombinedOpenRiskPct: 1.5, MaxCombinedNotionalPct: 600, MaxConcurrentBaskets: 2,
      MinMarginLevelPct: 250, MaxMarginUsagePct: 25,
    },
    volatile: {
      AccountDailyLossLimitPct: 1.0, AccountDailyProfitTargetPct: 0.5, AccountMaxPeakDrawdownPct: 3,
      MaxCombinedOpenRiskPct: 0.25, MaxCombinedNotionalPct: 150, MaxConcurrentBaskets: 1,
      MinMarginLevelPct: 350, MaxMarginUsagePct: 12,
    },
  };
  return table[profile] ?? table.conservative;
}

/** ATR percentile of the last ~20 trading days → regime for both gold and silver. */
export type VolatilityRegime = "QUIET" | "NORMAL" | "ELEVATED" | "EXTREME";

export function volatilityRegime(atrPercentile: number): VolatilityRegime {
  if (atrPercentile < 10) return "QUIET";
  if (atrPercentile > 95) return "EXTREME";
  if (atrPercentile > 80) return "ELEVATED";
  return "NORMAL";
}

/** Extreme / dead markets: no new baskets (open ones still manage/exit). */
export function regimeBlocksNewEntries(regime: VolatilityRegime): boolean {
  return regime === "EXTREME" || regime === "QUIET";
}

/**
 * When ATR is elevated (or profile is already volatile), tighten toward the volatile preset.
 * Never loosens the base profile. Applies to gold and silver independently.
 */
export function effectiveMetalPreset(input: {
  baseProfile: string;
  atrPercentile: number;
  gold: boolean;
}): { regime: VolatilityRegime; preset: MetalPreset; tightened: boolean } {
  const regime = volatilityRegime(input.atrPercentile);
  const base = input.gold ? goldPreset(input.baseProfile) : silverPreset(input.baseProfile);
  const volatile = input.gold ? goldPreset("volatile") : silverPreset("volatile");
  if (input.baseProfile === "volatile") {
    return { regime, preset: base, tightened: false };
  }
  if (regime !== "ELEVATED" && regime !== "EXTREME") {
    return { regime, preset: base, tightened: false };
  }
  const merged = clampMetalPreset(
    {
      MaxPositions: Math.min(base.MaxPositions, volatile.MaxPositions),
      MaxBasketRiskPct: Math.min(base.MaxBasketRiskPct, volatile.MaxBasketRiskPct),
      BasketTargetPct: Math.min(base.BasketTargetPct, volatile.BasketTargetPct),
      DailyLossLimitPct: Math.min(base.DailyLossLimitPct, volatile.DailyLossLimitPct),
      DailyProfitTargetPct: Math.min(base.DailyProfitTargetPct, volatile.DailyProfitTargetPct),
      CooldownSeconds: Math.max(base.CooldownSeconds, volatile.CooldownSeconds),
      MaxCyclesPerDay: Math.min(base.MaxCyclesPerDay, volatile.MaxCyclesPerDay),
      StopATRMultiplier: Math.max(base.StopATRMultiplier, volatile.StopATRMultiplier),
      MinEntrySpacingATR: Math.max(base.MinEntrySpacingATR, volatile.MinEntrySpacingATR),
      MaxSpreadATRRatio: Math.min(base.MaxSpreadATRRatio, volatile.MaxSpreadATRRatio),
      MaxSpreadPrice: Math.min(base.MaxSpreadPrice, volatile.MaxSpreadPrice),
      MaxTotalLots: Math.min(base.MaxTotalLots, volatile.MaxTotalLots),
      MinSignalScore: Math.max(base.MinSignalScore, volatile.MinSignalScore),
    },
    input.gold,
  );
  return { regime, preset: merged, tightened: true };
}

export function validateMetalVsAccount(metal: MetalPreset, account: AccountPreset): string | null {
  if (metal.DailyLossLimitPct > account.AccountDailyLossLimitPct + 1e-9) {
    return "Per-metal DailyLossLimitPct exceeds AccountDailyLossLimitPct";
  }
  if (metal.MaxBasketRiskPct > account.MaxCombinedOpenRiskPct + 1e-9) {
    return "MaxBasketRiskPct exceeds MaxCombinedOpenRiskPct";
  }
  return null;
}

/** Pure symbol resolver against a provided market list (no MT5). */
export function resolveMetalSymbol(input: {
  preferred: string;
  aliases: string[];
  metalBase: "XAU" | "XAG";
  available: string[];
}): { symbol: string } | { error: string } {
  const findExact = (name: string) => input.available.find((s) => s.toUpperCase() === name.toUpperCase());
  const findPrefixed = (name: string) => {
    const upper = name.toUpperCase();
    const hits = input.available.filter(
      (s) => s.toUpperCase() === upper || s.toUpperCase().startsWith(upper),
    );
    return hits.length === 1 ? hits[0] : undefined;
  };
  if (input.preferred) {
    const hit = findExact(input.preferred) ?? findPrefixed(input.preferred);
    if (hit) return { symbol: hit };
  }
  for (const alias of input.aliases) {
    const hit = findExact(alias) ?? findPrefixed(alias);
    if (hit) return { symbol: hit };
  }
  const matches = input.available.filter((name) => {
    const upper = name.toUpperCase();
    return upper.includes(input.metalBase) && (upper.includes("USD") || upper.includes(input.metalBase === "XAU" ? "GOLD" : "SILVER"));
  });
  if (matches.length === 1) return { symbol: matches[0]! };
  if (matches.length === 0) return { error: `Symbol not found for ${input.metalBase}. Set an explicit symbol input.` };
  return { error: `Ambiguous symbols for ${input.metalBase}. Set an explicit symbol input.` };
}

export function newCycleId(metal: Metal, nowMs: number, seq: number): string {
  const day = new Date(nowMs).toISOString().slice(0, 10).replace(/-/g, "");
  return `${metal}-${day}-${String(seq).padStart(4, "0")}`;
}

export function canEnter(ctx: MetalContext, nowMs: number): string | null {
  if (!ctx.enabled) return "DISABLED";
  if (ctx.paused) return "PAUSED";
  if (ctx.state === "HALTED" || ctx.state === "RECOVERY" || ctx.state === "DAILY_LOCK") return ctx.state;
  if (ctx.state === "COOLDOWN" && nowMs < ctx.cooldownUntil) return "COOLDOWN";
  if (ctx.cyclesToday >= ctx.preset.MaxCyclesPerDay) return "MAX_CYCLES";
  if (ctx.state !== "IDLE" && ctx.state !== "COOLDOWN") return `BUSY_${ctx.state}`;
  return null;
}

export function transition(ctx: MetalContext, next: MetalState, nowMs: number): { ok: true; ctx: MetalContext } | { ok: false; error: string } {
  const cur = ctx.state;
  if (next === "HALTED" || next === "RECOVERY") {
    return { ok: true, ctx: { ...ctx, state: next } };
  }
  if (cur === "HALTED" && next !== "IDLE") {
    return { ok: false, error: "HALTED requires operator reset to IDLE when flat" };
  }
  if (cur === "IDLE" && next === "ENTERING") {
    const blocked = canEnter(ctx, nowMs);
    if (blocked) return { ok: false, error: blocked };
    const cyclesToday = ctx.cyclesToday + 1;
    return {
      ok: true,
      ctx: {
        ...ctx,
        cyclesToday,
        cycleId: newCycleId(ctx.metal, nowMs, cyclesToday),
        state: "ENTERING",
      },
    };
  }
  if (cur === "ENTERING" && next === "MANAGING") return { ok: true, ctx: { ...ctx, state: "MANAGING" } };
  if (cur === "MANAGING" && next === "EXITING") return { ok: true, ctx: { ...ctx, state: "EXITING" } };
  if (cur === "EXITING" && next === "COOLDOWN") {
    return {
      ok: true,
      ctx: {
        ...ctx,
        state: "COOLDOWN",
        cooldownUntil: nowMs + ctx.preset.CooldownSeconds * 1000,
        cycleId: "",
      },
    };
  }
  // Emergency / protective exit from any active basket state.
  if (next === "EXITING" && (cur === "ENTERING" || cur === "MANAGING" || cur === "IDLE")) {
    return { ok: true, ctx: { ...ctx, state: "EXITING" } };
  }
  if (cur === "COOLDOWN" && next === "IDLE") {
    if (nowMs < ctx.cooldownUntil) return { ok: false, error: "COOLDOWN active" };
    return { ok: true, ctx: { ...ctx, state: "IDLE" } };
  }
  if (next === "DAILY_LOCK") return { ok: true, ctx: { ...ctx, state: "DAILY_LOCK" } };
  if (cur === "DAILY_LOCK" && next === "IDLE") return { ok: true, ctx: { ...ctx, state: "IDLE" } };
  if (cur === "HALTED" && next === "IDLE") return { ok: true, ctx: { ...ctx, state: "IDLE", blockReason: "" } };
  return { ok: false, error: `Illegal transition ${cur} -> ${next}` };
}

export function initContext(input: {
  metal: Metal;
  enabled: boolean;
  preferred: string;
  aliases: string[];
  magic: number;
  preset: MetalPreset;
  available: string[];
}): MetalContext {
  const base: MetalContext = {
    metal: input.metal,
    enabled: input.enabled,
    symbol: "",
    magic: input.magic,
    state: "INIT",
    blockReason: "",
    paused: false,
    cycleId: "",
    cyclesToday: 0,
    cooldownUntil: 0,
    preset: input.preset,
  };
  if (!input.enabled) return { ...base, state: "IDLE" };
  const resolved = resolveMetalSymbol({
    preferred: input.preferred,
    aliases: input.aliases,
    metalBase: input.metal,
    available: input.available,
  });
  if ("error" in resolved) {
    return { ...base, state: "HALTED", blockReason: resolved.error };
  }
  return { ...base, symbol: resolved.symbol, state: "IDLE" };
}

export function confidenceShare(score: number, minScore: number): number {
  const above = score - minScore;
  if (above >= 20) return 1;
  if (above >= 10) return 0.75;
  return 0.5;
}
