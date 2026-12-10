import { describe, expect, it } from "vitest";
import { decryptString, encryptString } from "./crypto.js";

const key = {
  id: "test-1",
  key: Buffer.from("0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef", "hex"),
};

describe("encryptString", () => {
  it("round-trips a secret", () => {
    const payload = encryptString("sample-device-secret", key);
    expect(payload.startsWith("test-1.")).toBe(true);
    expect(decryptString(payload, key)).toBe("sample-device-secret");
  });

  it("rejects a tampered payload", () => {
    const payload = encryptString("sample-device-secret", key);
    const parts = payload.split(".");
    parts[3] = Buffer.from("tampered").toString("base64url");
    expect(() => decryptString(parts.join("."), key)).toThrow();
  });
});
