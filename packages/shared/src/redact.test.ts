import { describe, expect, it } from "vitest";
import { REDACTED, isSensitiveKey, redactDeep, redactSensitiveString, scrubSentryEvent } from "./redact.js";

describe("redact", () => {
  it("flags sensitive keys", () => {
    expect(isSensitiveKey("deviceSecret")).toBe(true);
    expect(isSensitiveKey("mt5Password")).toBe(true);
    expect(isSensitiveKey("X-Signature")).toBe(true);
    expect(isSensitiveKey("equity")).toBe(false);
  });

  it("scrubs strings and nested event payloads", () => {
    expect(redactSensitiveString("Authorization: Bearer abc.def.ghi")).toContain(REDACTED);
    expect(redactSensitiveString("password=SuperSecret1!")).toBe(`password=${REDACTED}`);
    expect(redactSensitiveString("sk_live_ABC123xyz")).toContain(REDACTED);

    const event = scrubSentryEvent({
      message: "pair failed",
      extra: {
        deviceSecret: "fixture-device-secret-should-not-leak",
        mt5Password: "SampleHostedPass!99",
        equity: 10184.2,
        note: "token=abc123",
      },
      request: {
        headers: {
          authorization: "Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig",
          "x-signature": "deadbeef",
        },
      },
    });

    const json = JSON.stringify(event);
    expect(json).not.toContain("fixture-device-secret");
    expect(json).not.toContain("SampleHostedPass");
    expect(json).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(json).not.toContain("deadbeef");
    expect(event.extra).toMatchObject({ equity: 10184.2, deviceSecret: REDACTED, mt5Password: REDACTED });
  });

  it("redacts deeply without throwing on cycles of depth", () => {
    const nested = redactDeep({ a: { b: { c: { password: "x", ok: 1 } } } });
    expect(nested).toEqual({ a: { b: { c: { password: REDACTED, ok: 1 } } } });
  });
});
