export const packageName = "@metalbasket/shared" as const;

export { decideAccess, isPublicPath, isStepUpFresh, STEP_UP_WINDOW_MS } from "./authz.js";
export type { AccessDecision, AppRole } from "./authz.js";
export { onboardingStep } from "./onboarding.js";
export type { AccessChoice, AccountSnapshot, OnboardingStep, OnboardingStepId, ReferralState } from "./onboarding.js";
export { linkState, overviewNotice } from "./link.js";
export type { LinkState, OverviewNotice } from "./link.js";
