import { describe, expect, it } from "vitest";
import { decryptString, encryptString, hashPairingCode, loadEncryptionKey } from "./crypto.js";

describe("encryption at rest", () => {
  it("loads the 32-byte key and stores a key-id prefix", () => {
    process.env.APP_ENCRYPTION_KEY =
      process.env.APP_ENCRYPTION_KEY ??
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    process.env.APP_ENCRYPTION_KEY_ID = process.env.APP_ENCRYPTION_KEY_ID ?? "dev-1";
    const material = loadEncryptionKey();
    expect(material.key.byteLength).toBe(32);
    const payload = encryptString("sample-device-secret-not-for-production");
    expect(payload.startsWith(`${material.id}.`)).toBe(true);
    expect(payload.split(".")).toHaveLength(4);
    expect(decryptString(payload)).toBe("sample-device-secret-not-for-production");
  });

  it("hashes pairing codes without keeping the plaintext form", () => {
    const hash = hashPairingCode("PAIR-SAMPLE");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain("PAIR");
  });
});
