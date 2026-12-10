/** Session 11: AccountGuard, ExposureCap, Calendar, Risk, Signals (TS mirror). */

import type { AccountPreset, Metal } from "./core.js";

export type GuardState = "OK" | "ENTRY_LOCK" | "CLOSE_ALL_LOCK" | "HALTED";

export type AccountGuard = {
  state: GuardState;
  reason: string;
  equityHighWater: number;
  dayStartEquity: number;
  dayStamp: number;
  needsOperatorReset: boolean;
};

export function guardInit(equity: number, nowMs: number): AccountGuard {
  return {
    state: "OK",
    reason: "",
    equityHighWater: equity,
    dayStartEquity: equity,
    dayStamp: nowMs,
    needsOperatorReset: false,
  };
}

function sameBrokerDay(a: number, b: number): boolean {
  const da = new Date(a);
  const db = new Date(b);
  return da.getUTCFullYear() === db.getUTCFullYear() && da.getUTCMonth() === db.getUTCMonth() && da.getUTCDate() === db.getUTCDate();
}

export function guardEvaluate(
  guard: AccountGuard,
  preset: AccountPreset,
  input: {
    equity: number;
    botDailyPnl: number;
    marginLevelPct: number;
    marginUsagePct: number;
    nowMs: number;
  },
): AccountGuard {
  let next = { ...guard };
  if (!sameBrokerDay(next.dayStamp, input.nowMs)) {
    next.dayStamp = input.nowMs;
    next.dayStartEquity = input.equity;
    if ((next.state === "ENTRY_LOCK" || next.state === "CLOSE_ALL_LOCK") && !next.needsOperatorReset) {
      next.state = "OK";
      next.reason = "";
    }
  }
  if (input.equity > next.equityHighWater) next.equityHighWater = input.equity;
  if (next.state === "HALTED") return next;

  const ddPct =
    next.equityHighWater <= 0 ? 0 : (100 * (next.equityHighWater - input.equity)) / next.equityHighWater;
  if (ddPct >= preset.AccountMaxPeakDrawdownPct) {
    return { ...next, state: "HALTED", reason: "PEAK_DRAWDOWN", needsOperatorReset: true };
  }

  const lossLimit = (-Math.abs(preset.AccountDailyLossLimitPct) * input.equity) / 100;
  if (input.botDailyPnl <= lossLimit) {
    return { ...next, state: "CLOSE_ALL_LOCK", reason: "ACCOUNT_DAILY_LOSS" };
  }

  const profitTarget = (Math.abs(preset.AccountDailyProfitTargetPct) * input.equity) / 100;
  if (input.botDailyPnl >= profitTarget) {
    return { ...next, state: "ENTRY_LOCK", reason: "ACCOUNT_DAILY_PROFIT" };
  }

  if (input.marginLevelPct > 0 && input.marginLevelPct < preset.MinMarginLevelPct) {
    return { ...next, state: "ENTRY_LOCK", reason: "MARGIN_LEVEL" };
  }
  if (input.marginUsagePct > preset.MaxMarginUsagePct) {
    return { ...next, state: "ENTRY_LOCK", reason: "MARGIN_USAGE" };
  }
  return next;
}

export function guardAllowsEntries(g: AccountGuard): boolean {
  return g.state === "OK";
}

export function guardRequiresCloseAll(g: AccountGuard): boolean {
  return g.state === "CLOSE_ALL_LOCK" || g.state === "HALTED";
}

export function guardResetHalt(g: AccountGuard, flat: boolean): AccountGuard | null {
  if (!flat || g.state !== "HALTED") return null;
  return { ...g, state: "OK", reason: "", needsOperatorReset: false };
}

export type OpenRisk = {
  openRiskMoney: number;
  openNotionalMoney: number;
  goldDirection: number;
  silverDirection: number;
};

export function roundLotDown(volume: number, vmin: number, vstep: number): number {
  if (volume < vmin) return 0;
  if (vstep <= 0) return vmin;
  const rounded = Math.floor((volume + 1e-12) / vstep) * vstep;
  return rounded + 1e-12 < vmin ? 0 : rounded;
}

export function applyExposureCap(input: {
  preset: AccountPreset;
  open: OpenRisk;
  metal: Metal;
  proposedDirection: number;
  equity: number;
  proposedRiskMoney: number;
  proposedNotionalMoney: number;
  proposedVolume: number;
  volumeMin: number;
  volumeStep: number;
  corrMode: "SAME_DIRECTION_FULL" | "BLOCK_OPPOSITE";
}): { allowed: boolean; volume: number; reason: string } {
  const { preset, open, metal, equity } = input;
  if (equity <= 0 || input.proposedVolume <= 0) return { allowed: false, volume: 0, reason: "INVALID" };

  const otherDir = metal === "XAU" ? open.silverDirection : open.goldDirection;
  const selfDir = metal === "XAU" ? open.goldDirection : open.silverDirection;
  if (preset.MaxConcurrentBaskets <= 1 && otherDir !== 0 && selfDir === 0) {
    return { allowed: false, volume: 0, reason: "MAX_BASKETS" };
  }
  if (input.corrMode === "BLOCK_OPPOSITE" && otherDir !== 0 && otherDir !== input.proposedDirection) {
    return { allowed: false, volume: 0, reason: "BLOCK_OPPOSITE" };
  }

  const roomRisk = (equity * preset.MaxCombinedOpenRiskPct) / 100 - open.openRiskMoney;
  const roomNotional = (equity * preset.MaxCombinedNotionalPct) / 100 - open.openNotionalMoney;
  if (roomRisk <= 0 || roomNotional <= 0) return { allowed: false, volume: 0, reason: "CAP_SKIP" };

  let scale = 1;
  if (input.proposedRiskMoney > roomRisk && input.proposedRiskMoney > 0) {
    scale = Math.min(scale, roomRisk / input.proposedRiskMoney);
  }
  if (input.proposedNotionalMoney > roomNotional && input.proposedNotionalMoney > 0) {
    scale = Math.min(scale, roomNotional / input.proposedNotionalMoney);
  }
  const volume = roundLotDown(input.proposedVolume * scale, input.volumeMin, input.volumeStep);
  if (volume <= 0) return { allowed: false, volume: 0, reason: "CAP_SKIP" };
  return { allowed: true, volume, reason: scale < 1 - 1e-9 ? "CAP_REDUCED" : "OK" };
}

export type CalendarConfig = {
  NewsBeforeMinutes: number;
  NewsAfterMinutes: number;
  RolloverExcludeMinutes: number;
  FridayFlatMinutes: number;
  CloseBeforeWeekend: boolean;
  RolloverHourGmt: number;
  /** Silver-only tighter gates (mirror Calendar.mqh). */
  SilverRolloverExcludeMinutes: number;
  SilverNewsBeforeMinutes: number;
  SilverNewsAfterMinutes: number;
  BlockSilverAsia: boolean;
};

export const defaultCalendar: CalendarConfig = {
  NewsBeforeMinutes: 30,
  NewsAfterMinutes: 30,
  RolloverExcludeMinutes: 15,
  FridayFlatMinutes: 30,
  CloseBeforeWeekend: true,
  RolloverHourGmt: 21,
  SilverRolloverExcludeMinutes: 25,
  SilverNewsBeforeMinutes: 45,
  SilverNewsAfterMinutes: 45,
  BlockSilverAsia: true,
};

export function isAsiaSessionGmt(nowMs: number): boolean {
  const hour = new Date(nowMs).getUTCHours();
  return hour >= 0 && hour < 7;
}

export function sessionAllowsEntries(
  nowMs: number,
  nextNewsMs: number | null,
  cfg: CalendarConfig = defaultCalendar,
): { allow: boolean; reason: string; closeOpen: boolean } {
  const d = new Date(nowMs);
  const dow = d.getUTCDay(); // 0 Sun
  const minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
  if (dow === 0 || dow === 6) {
    return { allow: false, reason: "WEEKEND_FLAT", closeOpen: cfg.CloseBeforeWeekend };
  }
  if (dow === 5 && minutes >= 24 * 60 - cfg.FridayFlatMinutes) {
    return { allow: false, reason: "WEEKEND_FLAT", closeOpen: cfg.CloseBeforeWeekend };
  }
  const center = cfg.RolloverHourGmt * 60;
  if (minutes >= center - cfg.RolloverExcludeMinutes && minutes <= center + cfg.RolloverExcludeMinutes) {
    return { allow: false, reason: "ROLLOVER", closeOpen: false };
  }
  if (nextNewsMs != null) {
    const before = cfg.NewsBeforeMinutes * 60_000;
    const after = cfg.NewsAfterMinutes * 60_000;
    if (nowMs >= nextNewsMs - before && nowMs <= nextNewsMs + after) {
      return { allow: false, reason: "NEWS_BLACKOUT", closeOpen: false };
    }
  }
  return { allow: true, reason: "", closeOpen: false };
}

/** Per-metal gate: silver gets wider rollover/news and optional Asia block. */
export function sessionAllowsEntriesForMetal(
  metal: Metal,
  nowMs: number,
  nextNewsMs: number | null,
  cfg: CalendarConfig = defaultCalendar,
): { allow: boolean; reason: string; closeOpen: boolean } {
  const local: CalendarConfig =
    metal === "XAG"
      ? {
          ...cfg,
          RolloverExcludeMinutes: Math.max(cfg.RolloverExcludeMinutes, cfg.SilverRolloverExcludeMinutes),
          NewsBeforeMinutes: Math.max(cfg.NewsBeforeMinutes, cfg.SilverNewsBeforeMinutes),
          NewsAfterMinutes: Math.max(cfg.NewsAfterMinutes, cfg.SilverNewsAfterMinutes),
        }
      : cfg;
  const base = sessionAllowsEntries(nowMs, nextNewsMs, local);
  if (!base.allow) return base;
  if (metal === "XAG" && cfg.BlockSilverAsia && isAsiaSessionGmt(nowMs)) {
    return { allow: false, reason: "ASIA_SILVER", closeOpen: false };
  }
  return base;
}

export function confidenceShare(score: number, minScore: number, mode: "ON" | "OFF"): number {
  if (mode === "OFF") return 1;
  const above = score - minScore;
  if (above >= 20) return 1;
  if (above >= 10) return 0.75;
  return 0.5;
}

export function computeBasketVolume(input: {
  equity: number;
  maxBasketRiskPct: number;
  stopDistancePrice: number;
  tickSize: number;
  tickValue: number;
  volumeMin: number;
  volumeStep: number;
  maxTotalLots: number;
  score: number;
  minSignalScore: number;
  confidenceMode: "ON" | "OFF";
}): { volume: number; riskMoney: number; share: number; reason: string } {
  const share = confidenceShare(input.score, input.minSignalScore, input.confidenceMode);
  if (input.score < input.minSignalScore) return { volume: 0, riskMoney: 0, share, reason: "SCORE" };
  if (input.equity <= 0 || input.stopDistancePrice <= 0 || input.tickSize <= 0 || input.tickValue <= 0) {
    return { volume: 0, riskMoney: 0, share, reason: "INVALID" };
  }
  const budget = (input.equity * input.maxBasketRiskPct) / 100 * share;
  const riskPerLot = (input.stopDistancePrice / input.tickSize) * input.tickValue;
  let volume = Math.min(budget / riskPerLot, input.maxTotalLots);
  volume = roundLotDown(volume, input.volumeMin, input.volumeStep);
  if (volume <= 0) return { volume: 0, riskMoney: 0, share, reason: "MIN_LOT" };
  const riskMoney = volume * riskPerLot;
  if (riskMoney > budget + 1e-6) return { volume: 0, riskMoney: 0, share, reason: "BUDGET" };
  return { volume, riskMoney, share, reason: "OK" };
}

export type ScoreWeights = {
  Trend: number;
  Momentum: number;
  Volatility: number;
  Volume: number;
  Session: number;
  Spread: number;
  Room: number;
};

export const defaultWeights: ScoreWeights = {
  Trend: 20, Momentum: 15, Volatility: 15, Volume: 15, Session: 10, Spread: 10, Room: 15,
};

export function weightsValid(w: ScoreWeights): boolean {
  return w.Trend + w.Momentum + w.Volatility + w.Volume + w.Session + w.Spread + w.Room === 100;
}

export function composeScore(
  w: ScoreWeights,
  baseOk: boolean,
  parts: { trend: number; momentum: number; volatility: number; volume: number; session: number; spread: number; room: number },
): number {
  if (!baseOk) return 0;
  const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
  return (
    clamp(parts.trend, w.Trend) +
    clamp(parts.momentum, w.Momentum) +
    clamp(parts.volatility, w.Volatility) +
    clamp(parts.volume, w.Volume) +
    clamp(parts.session, w.Session) +
    clamp(parts.spread, w.Spread) +
    clamp(parts.room, w.Room)
  );
}

export function scoreVolatility(atrPercentile: number, maxPts = 15): number {
  if (atrPercentile < 10 || atrPercentile > 95) return 0;
  if (atrPercentile >= 25 && atrPercentile <= 80) return maxPts;
  return Math.floor(maxPts / 2);
}

export function scoreVolume(volRatio: number, maxPts = 15): number {
  if (volRatio <= 1) return 0;
  if (volRatio >= 2) return maxPts;
  if (volRatio >= 1.5) return Math.floor((8 * maxPts) / 15);
  return Math.min(maxPts, Math.round((volRatio - 1) * 8));
}

/** Record entry latency for p95 assertions (sim clock). */
export function entryLatency(barCloseMs: number, orderSendMs: number, fillMs: number) {
  return {
    barToSendMs: orderSendMs - barCloseMs,
    sendToFillMs: fillMs - orderSendMs,
  };
}

export function latencyP95(samples: number[]): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1);
  return sorted[idx]!;
}

/** Broker calendar day start (UTC mirror of MbBrokerDayStart). */
export function brokerDayStartMs(nowMs: number): number {
  const d = new Date(nowMs);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export type BotDeal = {
  magic: number;
  profit: number;
  swap?: number;
  commission?: number;
  fee?: number;
  timeMs: number;
  type?: "buy" | "sell" | "balance";
};

export type BotOpenPosition = {
  magic: number;
  profit: number;
  swap?: number;
};

/** Combined bot realized + open P&L since broker-day start (SPEC AccountDailyLossLimitPct). */
export function botDailyPnl(input: {
  magics: number[];
  nowMs: number;
  closedDeals: BotDeal[];
  openPositions: BotOpenPosition[];
}): number {
  const dayStart = brokerDayStartMs(input.nowMs);
  const owned = new Set(input.magics);
  let sum = 0;
  for (const deal of input.closedDeals) {
    if (!owned.has(deal.magic)) continue;
    if (deal.timeMs < dayStart || deal.timeMs > input.nowMs) continue;
    if (deal.type === "balance") continue;
    sum += deal.profit + (deal.swap ?? 0) + (deal.commission ?? 0) + (deal.fee ?? 0);
  }
  for (const pos of input.openPositions) {
    if (!owned.has(pos.magic)) continue;
    sum += pos.profit + (pos.swap ?? 0);
  }
  return sum;
}

export type EconEvent = {
  timeMs: number;
  currency: string;
  importance: "low" | "medium" | "high";
  countryCode?: string;
};

export type NewsFeedResult = {
  ok: boolean;
  newsMs: number | null;
  reason: string;
};

/** Mirror of NewsFeed.mqh: high-impact USD event that is active or next. */
export function fetchHighImpactUsdNews(
  nowMs: number,
  events: EconEvent[],
  newsBeforeMinutes: number,
  newsAfterMinutes: number,
  feedAvailable = true,
): NewsFeedResult {
  if (!feedAvailable) return { ok: false, newsMs: null, reason: "NEWS_FEED" };
  const beforeMs = Math.max(0, newsBeforeMinutes) * 60_000;
  const afterMs = Math.max(0, newsAfterMinutes) * 60_000;
  const usd = events.filter(
    (e) =>
      e.importance === "high" &&
      (e.currency === "USD" || e.countryCode === "US" || e.countryCode === "USA"),
  );
  let active: number | null = null;
  let upcoming: number | null = null;
  for (const e of usd) {
    const t = e.timeMs;
    if (nowMs >= t - beforeMs && nowMs <= t + afterMs) {
      if (active == null || Math.abs(t - nowMs) < Math.abs(active - nowMs)) active = t;
    } else if (t > nowMs) {
      if (upcoming == null || t < upcoming) upcoming = t;
    }
  }
  return { ok: true, newsMs: active ?? upcoming, reason: "" };
}

export function resolveNewsForFilter(input: {
  useNewsFilter: boolean;
  nowMs: number;
  events: EconEvent[];
  cfg?: CalendarConfig;
  feedAvailable?: boolean;
  testerOrOptimize?: boolean;
}): NewsFeedResult {
  if (!input.useNewsFilter) return { ok: true, newsMs: null, reason: "" };
  const cfg = input.cfg ?? defaultCalendar;
  const before = Math.max(cfg.NewsBeforeMinutes, cfg.SilverNewsBeforeMinutes);
  const after = Math.max(cfg.NewsAfterMinutes, cfg.SilverNewsAfterMinutes);
  const feed = fetchHighImpactUsdNews(input.nowMs, input.events, before, after, input.feedAvailable ?? true);
  if (!feed.ok && input.testerOrOptimize) return { ok: true, newsMs: null, reason: "" };
  return feed;
}
