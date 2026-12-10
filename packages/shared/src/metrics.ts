export type BasketMetric = {
  netPnl: number;
  initialRisk: number;
  openedAt: string;
  closedAt: string;
  exitReason: string;
  signalScore: number | null;
  metal: "XAU" | "XAG";
  direction: string;
};

export type DayMetric = {
  date: string;
  startEquity: number;
  endEquity: number;
  netDeposits: number;
};

export type PerformanceSummary = {
  netPnl: number;
  winRate: number | null;
  profitFactor: number | null;
  expectancyR: number | null;
  returnPct: number | null;
  maxDrawdownPct: number | null;
  baskets: number;
  averageDurationMs: number | null;
  sharpe: number | null;
  maxConsecutiveWins: number;
  maxConsecutiveLosses: number;
  smallSample: boolean;
};

export function timeWeightedReturn(days: DayMetric[]): number | null {
  if (days.length === 0) return null;
  const product = days.reduce((total, day) => {
    if (day.startEquity === 0) return total;
    const daily = (day.endEquity - day.startEquity - day.netDeposits) / day.startEquity;
    return total * (1 + daily);
  }, 1);
  return product - 1;
}

export function maxDrawdownPct(equities: number[]): number | null {
  if (equities.length === 0) return null;
  let peak = equities[0] ?? 0;
  let worst = 0;
  for (const equity of equities) {
    peak = Math.max(peak, equity);
    if (peak > 0) worst = Math.max(worst, (peak - equity) / peak);
  }
  return worst;
}

export function summarize(baskets: BasketMetric[], days: DayMetric[]): PerformanceSummary {
  const net = baskets.reduce((total, basket) => total + basket.netPnl, 0);
  const wins = baskets.filter((basket) => basket.netPnl > 0);
  const losses = baskets.filter((basket) => basket.netPnl < 0);
  const grossProfit = wins.reduce((total, basket) => total + basket.netPnl, 0);
  const grossLoss = Math.abs(losses.reduce((total, basket) => total + basket.netPnl, 0));
  const expectancy =
    baskets.length === 0
      ? null
      : baskets.reduce((total, basket) => total + (basket.initialRisk === 0 ? 0 : basket.netPnl / basket.initialRisk), 0) /
        baskets.length;
  const durations = baskets.map((basket) => new Date(basket.closedAt).getTime() - new Date(basket.openedAt).getTime());
  const returns = days
    .filter((day) => day.startEquity !== 0)
    .map((day) => (day.endEquity - day.startEquity - day.netDeposits) / day.startEquity);
  return {
    netPnl: net,
    winRate: baskets.length === 0 ? null : wins.length / baskets.length,
    profitFactor: grossLoss === 0 ? null : grossProfit / grossLoss,
    expectancyR: expectancy,
    returnPct: timeWeightedReturn(days),
    maxDrawdownPct: maxDrawdownPct(days.map((day) => day.endEquity)),
    baskets: baskets.length,
    averageDurationMs: durations.length === 0 ? null : durations.reduce((total, value) => total + value, 0) / durations.length,
    sharpe: sharpe(returns),
    maxConsecutiveWins: run(baskets, true),
    maxConsecutiveLosses: run(baskets, false),
    smallSample: baskets.length > 0 && baskets.length < 20,
  };
}

function run(baskets: BasketMetric[], wins: boolean): number {
  let best = 0;
  let current = 0;
  for (const basket of baskets) {
    const hit = wins ? basket.netPnl > 0 : basket.netPnl < 0;
    current = hit ? current + 1 : 0;
    best = Math.max(best, current);
  }
  return best;
}

function sharpe(returns: number[]): number | null {
  if (returns.length < 30) return null;
  const mean = returns.reduce((total, value) => total + value, 0) / returns.length;
  const variance = returns.reduce((total, value) => total + (value - mean) ** 2, 0) / returns.length;
  const deviation = Math.sqrt(variance);
  if (deviation === 0) return null;
  return (mean / deviation) * Math.sqrt(252);
}

export function settingsLabel(version: number, appliedAt: string | null): string {
  if (appliedAt) return `Applied version ${version}`;
  return `Saved as version ${version}. Applies when the gold basket is flat.`;
}
