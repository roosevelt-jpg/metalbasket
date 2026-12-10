export const HARD_LIMITS: Record<string, number> = {
  MaxBasketRiskPct: 1,
  MaxPositions: 5,
  AccountDailyLossLimitPct: 5,
  AccountMaxPeakDrawdownPct: 10,
  MaxCombinedOpenRiskPct: 2,
  MaxCombinedNotionalPct: 1000,
};

export type SettingBound = {
  param: string;
  metal: "XAU" | "XAG" | null;
  min: number;
  max: number;
  defaultValue: number;
  locked: boolean;
};

export function clampToLayers(value: number, bound: SettingBound | undefined): number {
  const hard = bound ? HARD_LIMITS[bound.param] : undefined;
  if (bound?.locked) return Math.min(bound.defaultValue, hard ?? bound.defaultValue);
  let next = value;
  if (bound) next = Math.min(bound.max, Math.max(bound.min, next));
  if (hard !== undefined) next = Math.min(hard, next);
  return next;
}
