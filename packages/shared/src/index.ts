export const packageName = "@metalbasket/shared" as const;

export { decideAccess, isPublicPath, isStepUpFresh, STEP_UP_WINDOW_MS } from "./authz.js";
export type { AccessDecision, AppRole } from "./authz.js";
