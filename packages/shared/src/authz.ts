export type AppRole = "USER" | "SUPPORT" | "ADMIN";

export type AccessDecision = "allow" | "login" | "twoFactor" | "forbidden";

const PUBLIC_PREFIXES = [
  "/",
  "/faq",
  "/risk",
  "/terms",
  "/privacy",
  "/login",
  "/signup",
  "/verify",
  "/support",
  "/maintenance",
  "/dev/components",
  "/robots.txt",
  "/sitemap.xml",
  "/opengraph-image",
  "/checker",
];

/** Paths that require a signed-in session (everything else may 404 publicly). */
const PRIVATE_PREFIXES = ["/app", "/admin", "/onboarding", "/2fa"];

const SUPPORT_DENIED_PREFIXES = ["/admin/settings", "/admin/referral"];

export const STEP_UP_WINDOW_MS = 5 * 60 * 1000;

export function isPrivatePath(pathname: string): boolean {
  return PRIVATE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function isPublicPath(pathname: string): boolean {
  if (pathname.startsWith("/api/auth")) return true;
  if (pathname === "/api/webhooks/stripe") return true;
  if (pathname === "/api/healthz") return true;
  if (pathname === "/api/market/quotes") return true;
  if (PUBLIC_PREFIXES.some((prefix) => pathname === prefix || (prefix !== "/" && pathname.startsWith(`${prefix}/`)))) {
    return true;
  }
  // Unknown non-private paths render the public 404 instead of bouncing to login.
  return !isPrivatePath(pathname) && !pathname.startsWith("/api/");
}

export function isStepUpFresh(
  verifiedAt: Date | null,
  now = new Date(),
  windowMs = STEP_UP_WINDOW_MS,
): boolean {
  if (!verifiedAt) return false;
  const age = now.getTime() - verifiedAt.getTime();
  return age >= 0 && age <= windowMs;
}

export function decideAccess(input: {
  pathname: string;
  role: AppRole | null;
  totpEnabled: boolean;
  twoFactorVerified: boolean;
}): AccessDecision {
  if (isPublicPath(input.pathname)) return "allow";
  if (!input.role) return "login";
  if (input.totpEnabled && !input.twoFactorVerified && input.pathname !== "/2fa") return "twoFactor";
  if (input.pathname.startsWith("/admin")) {
    if (input.role === "USER") return "forbidden";
    if (
      input.role === "SUPPORT" &&
      SUPPORT_DENIED_PREFIXES.some((prefix) => input.pathname === prefix || input.pathname.startsWith(`${prefix}/`))
    ) {
      return "forbidden";
    }
  }
  return "allow";
}
