/**
 * Shared response headers for the Next app.
 * When a nonce is provided, script-src uses that nonce and strict-dynamic
 * (no 'unsafe-inline' for scripts). Dev keeps 'unsafe-eval' for HMR.
 */
export function securityHeaders(nonce?: string): Record<string, string> {
  const isDev = process.env.NODE_ENV === "development";
  const scriptSrc = nonce
    ? [
        "script-src",
        "'self'",
        `'nonce-${nonce}'`,
        "'strict-dynamic'",
        ...(isDev ? ["'unsafe-eval'"] : []),
      ].join(" ")
    : `script-src 'self'${isDev ? " 'unsafe-inline' 'unsafe-eval'" : ""}`;

  const headers: Record<string, string> = {
    "Content-Security-Policy": [
      "default-src 'self'",
      scriptSrc,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "),
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "X-DNS-Prefetch-Control": "off",
  };
  if (nonce) headers["x-nonce"] = nonce;
  return headers;
}
