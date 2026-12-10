import { describe, expect, it } from "vitest";
import { securityHeaders } from "./security-headers";

describe("securityHeaders", () => {
  it("sets HSTS, frame deny, and a nonce CSP without script unsafe-inline", () => {
    const headers = securityHeaders("abc123");
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["Strict-Transport-Security"]).toContain("max-age=");
    expect(headers["Content-Security-Policy"]).toContain("nonce-abc123");
    expect(headers["Content-Security-Policy"]).toContain("'strict-dynamic'");
    expect(headers["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    expect(headers["Content-Security-Policy"]).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(headers["x-nonce"]).toBe("abc123");
  });
});
