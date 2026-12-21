import { describe, expect, it } from "vitest";
import { decideAccess, isStepUpFresh } from "./authz.js";

describe("decideAccess", () => {
  it("sends anonymous visitors on the app to sign in", () => {
    expect(
      decideAccess({ pathname: "/app", role: null, totpEnabled: false, twoFactorVerified: false }),
    ).toBe("login");
  });

  it("lets a user open the app and blocks admin routes", () => {
    expect(
      decideAccess({ pathname: "/app", role: "USER", totpEnabled: false, twoFactorVerified: false }),
    ).toBe("allow");
    expect(
      decideAccess({ pathname: "/admin", role: "USER", totpEnabled: false, twoFactorVerified: false }),
    ).toBe("forbidden");
  });

  it("lets support read verifications and blocks referral settings", () => {
    expect(
      decideAccess({
        pathname: "/admin/verifications",
        role: "SUPPORT",
        totpEnabled: true,
        twoFactorVerified: true,
      }),
    ).toBe("allow");
    expect(
      decideAccess({
        pathname: "/admin/referral",
        role: "SUPPORT",
        totpEnabled: true,
        twoFactorVerified: true,
      }),
    ).toBe("forbidden");
    expect(
      decideAccess({
        pathname: "/admin/settings",
        role: "SUPPORT",
        totpEnabled: true,
        twoFactorVerified: true,
      }),
    ).toBe("forbidden");
  });

  it("requires a second factor before an admin enters the console", () => {
    expect(
      decideAccess({ pathname: "/admin", role: "ADMIN", totpEnabled: true, twoFactorVerified: false }),
    ).toBe("twoFactor");
    expect(
      decideAccess({ pathname: "/admin", role: "ADMIN", totpEnabled: true, twoFactorVerified: true }),
    ).toBe("allow");
  });

  it("leaves the public site open", () => {
    expect(
      decideAccess({ pathname: "/", role: null, totpEnabled: false, twoFactorVerified: false }),
    ).toBe("allow");
    expect(
      decideAccess({ pathname: "/login", role: null, totpEnabled: false, twoFactorVerified: false }),
    ).toBe("allow");
    expect(
      decideAccess({
        pathname: "/api/market/quotes",
        role: null,
        totpEnabled: false,
        twoFactorVerified: false,
      }),
    ).toBe("allow");
    expect(
      decideAccess({
        pathname: "/this-route-does-not-exist",
        role: null,
        totpEnabled: false,
        twoFactorVerified: false,
      }),
    ).toBe("allow");
  });
});

describe("isStepUpFresh", () => {
  const now = new Date("2026-12-10T12:00:00Z");

  it("accepts a grant inside five minutes", () => {
    expect(isStepUpFresh(new Date("2026-12-10T11:56:00Z"), now)).toBe(true);
  });

  it("rejects a grant older than five minutes", () => {
    expect(isStepUpFresh(new Date("2026-12-10T11:54:00Z"), now)).toBe(false);
  });

  it("rejects a missing or future grant", () => {
    expect(isStepUpFresh(null, now)).toBe(false);
    expect(isStepUpFresh(new Date("2026-12-10T12:01:00Z"), now)).toBe(false);
  });
});
