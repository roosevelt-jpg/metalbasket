import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { accountPreset, goldPreset } from "./core.js";
import {
  applyExposureCap,
  composeScore,
  computeBasketVolume,
  defaultWeights,
  entryLatency,
  evaluateReferenceGate,
  guardAllowsEntries,
  guardEvaluate,
  guardInit,
  guardRequiresCloseAll,
  guardResetHalt,
  latencyP95,
  parseForexFactoryJson,
  parseReferenceQuoteJson,
  scoreVolatility,
  scoreVolume,
  sessionAllowsEntries,
  sessionAllowsEntriesForMetal,
  botDailyPnl,
  brokerDayStartMs,
  fetchHighImpactUsdNews,
  resolveNewsForFilter,
  weightsValid,
} from "./guards.js";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures");

const account = accountPreset("conservative");

describe("AccountGuard", () => {
  it("locks on daily loss, profit, margin, and peak drawdown", () => {
    let g = guardInit(10_000, Date.parse("2026-12-10T10:00:00Z"));
    g = guardEvaluate(g, account, {
      equity: 10_000,
      botDailyPnl: -200, // 2% > 1.5% limit
      marginLevelPct: 500,
      marginUsagePct: 5,
      nowMs: Date.parse("2026-12-10T11:00:00Z"),
    });
    expect(g.state).toBe("CLOSE_ALL_LOCK");
    expect(guardRequiresCloseAll(g)).toBe(true);
    expect(guardAllowsEntries(g)).toBe(false);

    g = guardInit(10_000, Date.parse("2026-12-10T10:00:00Z"));
    g = guardEvaluate(g, account, {
      equity: 10_000,
      botDailyPnl: 80, // 0.8% > 0.75%
      marginLevelPct: 500,
      marginUsagePct: 5,
      nowMs: Date.parse("2026-12-10T11:00:00Z"),
    });
    expect(g.state).toBe("ENTRY_LOCK");
    expect(guardRequiresCloseAll(g)).toBe(false);

    g = guardInit(10_000, Date.parse("2026-12-10T10:00:00Z"));
    g = guardEvaluate(g, account, {
      equity: 10_000,
      botDailyPnl: 0,
      marginLevelPct: 200,
      marginUsagePct: 5,
      nowMs: Date.parse("2026-12-10T11:00:00Z"),
    });
    expect(g.reason).toBe("MARGIN_LEVEL");

    g = guardInit(10_000, Date.parse("2026-12-10T10:00:00Z"));
    g = guardEvaluate(g, { ...account, AccountMaxPeakDrawdownPct: 4 }, {
      equity: 9_500, // 5% DD from HWM 10000
      botDailyPnl: 0,
      marginLevelPct: 500,
      marginUsagePct: 5,
      nowMs: Date.parse("2026-12-10T11:00:00Z"),
    });
    expect(g.state).toBe("HALTED");
    expect(guardResetHalt(g, false)).toBeNull();
    expect(guardResetHalt(g, true)?.state).toBe("OK");
  });

  it("clears daily locks on the next broker day", () => {
    let g = guardInit(10_000, Date.parse("2026-12-10T10:00:00Z"));
    g = guardEvaluate(g, account, {
      equity: 10_000,
      botDailyPnl: 80,
      marginLevelPct: 500,
      marginUsagePct: 5,
      nowMs: Date.parse("2026-12-10T11:00:00Z"),
    });
    expect(g.state).toBe("ENTRY_LOCK");
    g = guardEvaluate(g, account, {
      equity: 10_000,
      botDailyPnl: 0,
      marginLevelPct: 500,
      marginUsagePct: 5,
      nowMs: Date.parse("2026-12-11T01:00:00Z"),
    });
    expect(g.state).toBe("OK");
  });
});

describe("ExposureCap", () => {
  it("blocks second basket when MaxConcurrentBaskets=1 and reduces volume to fit", () => {
    const blocked = applyExposureCap({
      preset: account,
      open: { openRiskMoney: 10, openNotionalMoney: 1000, goldDirection: 0, silverDirection: 1 },
      metal: "XAU",
      proposedDirection: 1,
      equity: 10_000,
      proposedRiskMoney: 20,
      proposedNotionalMoney: 5000,
      proposedVolume: 0.1,
      volumeMin: 0.01,
      volumeStep: 0.01,
      corrMode: "SAME_DIRECTION_FULL",
    });
    expect(blocked.reason).toBe("MAX_BASKETS");

    const opposite = applyExposureCap({
      preset: { ...account, MaxConcurrentBaskets: 2 },
      open: { openRiskMoney: 0, openNotionalMoney: 0, goldDirection: 0, silverDirection: 1 },
      metal: "XAU",
      proposedDirection: -1,
      equity: 10_000,
      proposedRiskMoney: 10,
      proposedNotionalMoney: 1000,
      proposedVolume: 0.05,
      volumeMin: 0.01,
      volumeStep: 0.01,
      corrMode: "BLOCK_OPPOSITE",
    });
    expect(opposite.reason).toBe("BLOCK_OPPOSITE");

    const reduced = applyExposureCap({
      preset: { ...account, MaxCombinedOpenRiskPct: 0.4 },
      open: { openRiskMoney: 30, openNotionalMoney: 0, goldDirection: 0, silverDirection: 0 },
      metal: "XAU",
      proposedDirection: 1,
      equity: 10_000, // max risk money = 40
      proposedRiskMoney: 40,
      proposedNotionalMoney: 1000,
      proposedVolume: 0.1,
      volumeMin: 0.01,
      volumeStep: 0.01,
      corrMode: "SAME_DIRECTION_FULL",
    });
    expect(reduced.allowed).toBe(true);
    expect(reduced.reason).toBe("CAP_REDUCED");
    expect(reduced.volume).toBeLessThan(0.1);
  });
});

describe("Calendar gates", () => {
  it("stands aside for news, rollover and Friday flat", () => {
    const news = Date.parse("2026-12-10T15:00:00Z");
    expect(sessionAllowsEntries(Date.parse("2026-12-10T14:40:00Z"), news).reason).toBe("NEWS_BLACKOUT");
    expect(sessionAllowsEntries(Date.parse("2026-12-10T21:05:00Z"), null).reason).toBe("ROLLOVER");
    expect(sessionAllowsEntries(Date.parse("2026-12-11T23:45:00Z"), null).reason).toBe("WEEKEND_FLAT"); // Friday
    expect(sessionAllowsEntries(Date.parse("2026-12-10T12:00:00Z"), null).allow).toBe(true);
  });

  it("applies stricter silver Asia, rollover and news windows", () => {
    // Gold allows Asia morning; silver blocks UTC 00:00–07:00.
    expect(sessionAllowsEntriesForMetal("XAU", Date.parse("2026-12-10T03:00:00Z"), null).allow).toBe(true);
    expect(sessionAllowsEntriesForMetal("XAG", Date.parse("2026-12-10T03:00:00Z"), null).reason).toBe("ASIA_SILVER");
    // ±25 min silver rollover vs ±15 gold around 21:00 GMT.
    expect(sessionAllowsEntriesForMetal("XAU", Date.parse("2026-12-10T21:20:00Z"), null).allow).toBe(true);
    expect(sessionAllowsEntriesForMetal("XAG", Date.parse("2026-12-10T21:20:00Z"), null).reason).toBe("ROLLOVER");
    // ±45 min silver news vs ±30 gold.
    const news = Date.parse("2026-12-10T15:00:00Z");
    expect(sessionAllowsEntriesForMetal("XAU", Date.parse("2026-12-10T14:20:00Z"), news).allow).toBe(true);
    expect(sessionAllowsEntriesForMetal("XAG", Date.parse("2026-12-10T14:20:00Z"), news).reason).toBe("NEWS_BLACKOUT");
  });
});

describe("Signal score and confidence sizing", () => {
  it("composes a 0–100 score and never sizes above the basket budget", () => {
    expect(weightsValid(defaultWeights)).toBe(true);
    const score = composeScore(defaultWeights, true, {
      trend: 20,
      momentum: 15,
      volatility: scoreVolatility(50),
      volume: scoreVolume(2),
      session: 10,
      spread: 10,
      room: 15,
    });
    expect(score).toBe(100);

    const rejected = composeScore(defaultWeights, false, {
      trend: 20, momentum: 15, volatility: 15, volume: 15, session: 10, spread: 10, room: 15,
    });
    expect(rejected).toBe(0);

    const gold = goldPreset("conservative");
    const sized = computeBasketVolume({
      equity: 10_000,
      maxBasketRiskPct: gold.MaxBasketRiskPct,
      stopDistancePrice: 5,
      tickSize: 0.01,
      tickValue: 0.01, // $0.01 per 0.01 move per lot → 500 ticks * 0.01 = $5/lot
      volumeMin: 0.01,
      volumeStep: 0.01,
      maxTotalLots: gold.MaxTotalLots,
      score: 65,
      minSignalScore: 65,
      confidenceMode: "ON",
    });
    // share 50% → budget = 10000 * 0.25% * 0.5 = 12.5; risk/lot = 5/0.01*0.01=5 → vol≈2.5 capped by MaxTotalLots 0.1
    expect(sized.reason).toBe("OK");
    expect(sized.share).toBe(0.5);
    expect(sized.riskMoney).toBeLessThanOrEqual(10_000 * gold.MaxBasketRiskPct * sized.share / 100 + 1e-6);

    const full = computeBasketVolume({
      equity: 10_000,
      maxBasketRiskPct: gold.MaxBasketRiskPct,
      stopDistancePrice: 5,
      tickSize: 0.01,
      tickValue: 0.01,
      volumeMin: 0.01,
      volumeStep: 0.01,
      maxTotalLots: gold.MaxTotalLots,
      score: 90,
      minSignalScore: 65,
      confidenceMode: "ON",
    });
    expect(full.share).toBe(1);
    expect(full.riskMoney).toBeLessThanOrEqual(10_000 * gold.MaxBasketRiskPct / 100 + 1e-6);
  });
});

describe("Entry latency logging", () => {
  it("records bar-to-send and send-to-fill with p95 under 1000 ms on fixtures", () => {
    const samples = [120, 80, 200, 450, 90, 110, 300, 150, 180, 220].map((barToSend, i) => {
      const bar = 1_000_000 + i * 10_000;
      const send = bar + barToSend;
      const fill = send + 40;
      return entryLatency(bar, send, fill).barToSendMs;
    });
    expect(latencyP95(samples)).toBeLessThan(1000);
  });
});

describe("Bot daily P&L", () => {
  it("sums realized deals and open floating for owned magics since broker day start", () => {
    const nowMs = Date.parse("2026-12-10T15:00:00Z");
    expect(brokerDayStartMs(nowMs)).toBe(Date.parse("2026-12-10T00:00:00Z"));
    const pnl = botDailyPnl({
      magics: [920001, 920002],
      nowMs,
      closedDeals: [
        { magic: 920001, profit: -40, commission: -2, swap: 0, timeMs: Date.parse("2026-12-10T10:00:00Z"), type: "sell" },
        { magic: 920002, profit: 25, commission: -1, timeMs: Date.parse("2026-12-10T12:00:00Z"), type: "buy" },
        { magic: 999999, profit: -500, timeMs: Date.parse("2026-12-10T11:00:00Z"), type: "buy" }, // foreign
        { magic: 920001, profit: -10, timeMs: Date.parse("2026-12-09T23:00:00Z"), type: "buy" }, // prior day
        { magic: 920001, profit: 0, timeMs: Date.parse("2026-12-10T08:00:00Z"), type: "balance" },
      ],
      openPositions: [
        { magic: 920001, profit: -30, swap: -1 },
        { magic: 111, profit: -100 },
      ],
    });
    // -40-2 + 25-1 + (-30-1) = -49
    expect(pnl).toBe(-49);

    const g = guardEvaluate(guardInit(10_000, nowMs), account, {
      equity: 10_000,
      botDailyPnl: pnl,
      marginLevelPct: 500,
      marginUsagePct: 5,
      nowMs,
    });
    // -49 is within 1.5% of 10k (-150); stay OK
    expect(g.state).toBe("OK");

    const locked = guardEvaluate(guardInit(10_000, nowMs), account, {
      equity: 10_000,
      botDailyPnl: -200,
      marginLevelPct: 500,
      marginUsagePct: 5,
      nowMs,
    });
    expect(locked.state).toBe("CLOSE_ALL_LOCK");
    expect(locked.reason).toBe("ACCOUNT_DAILY_LOSS");
  });
});

describe("USD news feed", () => {
  const nfp = Date.parse("2026-12-10T15:00:00Z");
  const events = [
    { timeMs: nfp, currency: "USD", importance: "high" as const, countryCode: "US" },
    { timeMs: Date.parse("2026-12-10T14:00:00Z"), currency: "EUR", importance: "high" as const },
    { timeMs: Date.parse("2026-12-10T16:00:00Z"), currency: "USD", importance: "low" as const },
  ];

  it("picks the active or next high-impact USD event and ignores others", () => {
    const during = fetchHighImpactUsdNews(Date.parse("2026-12-10T14:45:00Z"), events, 30, 30);
    expect(during.ok).toBe(true);
    expect(during.newsMs).toBe(nfp);
    expect(sessionAllowsEntriesForMetal("XAU", Date.parse("2026-12-10T14:45:00Z"), during.newsMs).reason).toBe(
      "NEWS_BLACKOUT",
    );

    const before = fetchHighImpactUsdNews(Date.parse("2026-12-10T12:00:00Z"), events, 30, 30);
    expect(before.newsMs).toBe(nfp);
    expect(sessionAllowsEntriesForMetal("XAU", Date.parse("2026-12-10T12:00:00Z"), before.newsMs).allow).toBe(true);
  });

  it("fails closed on live when the feed is unavailable, soft-fails in tester", () => {
    const live = resolveNewsForFilter({
      useNewsFilter: true,
      nowMs: Date.parse("2026-12-10T12:00:00Z"),
      events,
      feedAvailable: false,
      testerOrOptimize: false,
    });
    expect(live.ok).toBe(false);
    expect(live.reason).toBe("NEWS_FEED");

    const tester = resolveNewsForFilter({
      useNewsFilter: true,
      nowMs: Date.parse("2026-12-10T12:00:00Z"),
      events,
      feedAvailable: false,
      testerOrOptimize: true,
    });
    expect(tester.ok).toBe(true);
    expect(tester.newsMs).toBeNull();

    const off = resolveNewsForFilter({
      useNewsFilter: false,
      nowMs: Date.parse("2026-12-10T14:45:00Z"),
      events,
    });
    expect(off.ok).toBe(true);
    expect(off.newsMs).toBeNull();
  });

  it("uses a labelled sample Forex Factory calendar when the MT5 feed is down", () => {
    const raw = readFileSync(join(fixtures, "sample-forexfactory-calendar.json"), "utf8");
    const parsed = parseForexFactoryJson(raw);
    expect(parsed.sample).toBe(true);
    expect(raw).toMatch(/Sample · not a live Forex Factory calendar/);

    const merged = resolveNewsForFilter({
      useNewsFilter: true,
      nowMs: Date.parse("2026-12-10T14:45:00Z"),
      events: [],
      feedAvailable: false,
      forexFactoryEvents: parsed.events,
      forexFactoryAvailable: true,
    });
    expect(merged.ok).toBe(true);
    expect(merged.newsMs).toBe(Date.parse("2026-12-10T15:00:00Z"));
    expect(sessionAllowsEntriesForMetal("XAU", Date.parse("2026-12-10T14:45:00Z"), merged.newsMs).reason).toBe(
      "NEWS_BLACKOUT",
    );
  });
});

describe("Reference-price pause", () => {
  it("blocks entries on drift and fail-closes live when the feed is missing", () => {
    const raw = readFileSync(join(fixtures, "sample-reference-quotes.json"), "utf8");
    expect(raw).toMatch(/Sample · not a live reference feed/);
    const gold = parseReferenceQuoteJson(raw, "XAUUSD");
    expect(gold?.sample).toBe(true);
    expect(gold?.mid).toBeCloseTo(2650.25, 5);

    const drifted = evaluateReferenceGate({
      enabled: true,
      liveAccount: true,
      brokerMid: 2653.00,
      reference: gold,
      maxDriftPrice: 1.5,
    });
    expect(drifted.allowEntries).toBe(false);
    expect(drifted.reason).toBe("REF_PRICE_DRIFT");

    const aligned = evaluateReferenceGate({
      enabled: true,
      liveAccount: true,
      brokerMid: 2650.40,
      reference: gold,
      maxDriftPrice: 1.5,
    });
    expect(aligned.allowEntries).toBe(true);

    const liveMissing = evaluateReferenceGate({
      enabled: true,
      liveAccount: true,
      brokerMid: 2650.25,
      reference: null,
      maxDriftPrice: 1.5,
    });
    expect(liveMissing.reason).toBe("REF_PRICE_FEED");

    const demoMissing = evaluateReferenceGate({
      enabled: true,
      liveAccount: false,
      brokerMid: 2650.25,
      reference: null,
      maxDriftPrice: 1.5,
    });
    expect(demoMissing.allowEntries).toBe(true);
  });
});
