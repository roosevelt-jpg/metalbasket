export const packageName = "@metalbasket/shared" as const;

export {
  decideAccess,
  isPrivatePath,
  isPublicPath,
  isStepUpFresh,
  STEP_UP_WINDOW_MS,
} from "./authz.js";
export type { AccessDecision, AppRole } from "./authz.js";
export { onboardingStep } from "./onboarding.js";
export type { AccessChoice, AccountSnapshot, OnboardingStep, OnboardingStepId, ReferralState } from "./onboarding.js";
export { linkState, overviewNotice } from "./link.js";
export type { LinkState, OverviewNotice } from "./link.js";
export { settingsLabel, summarize, timeWeightedReturn, maxDrawdownPct } from "./metrics.js";
export type { BasketMetric, DayMetric, PerformanceSummary } from "./metrics.js";
export { HARD_LIMITS, clampToLayers } from "./bounds.js";
export type { SettingBound } from "./bounds.js";
export {
  REDACTED,
  isSensitiveKey,
  redactDeep,
  redactSensitiveString,
  scrubSentryEvent,
} from "./redact.js";
// KMS stays on @metalbasket/shared/kms — do not re-export here (keeps node:crypto out of the Next client graph).
