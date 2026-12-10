import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  clearKmsAudit,
  decryptHostedSecret,
  encryptHostedSecret,
  fingerprintHostedCiphertext,
  getKmsAudit,
} from "./kms.js";

const KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

describe("hosted KMS envelope", () => {
  beforeEach(() => {
    process.env.APP_ENCRYPTION_KEY = KEY;
    process.env.HOSTED_KMS_KEY_ID = "local-kms-dev-1";
    clearKmsAudit();
  });

  afterEach(() => {
    clearKmsAudit();
  });

  it("encrypts as web and never stores the plaintext in columns", () => {
    const columns = encryptHostedSecret("sample-mt5-master-not-real", "web");
    expect(columns.kmsKeyId).toBe("local-kms-dev-1");
    expect(columns.ciphertext).not.toContain("sample-mt5");
    expect(columns.wrappedDataKey).not.toContain("sample-mt5");
    expect(columns.ciphertext.split(".")).toHaveLength(3);
    expect(getKmsAudit().some((e) => e.op === "Encrypt" && e.identity === "web")).toBe(true);
  });

  it("denies decrypt to web identity", () => {
    const columns = encryptHostedSecret("sample-mt5-master-not-real", "web");
    expect(() => decryptHostedSecret(columns, "web")).toThrow(/Decrypt denied/);
    expect(getKmsAudit().some((e) => e.op === "Decrypt")).toBe(false);
  });

  it("allows agent identity to unwrap and logs the decrypt", () => {
    const columns = encryptHostedSecret("sample-mt5-master-not-real", "web");
    const plain = decryptHostedSecret(columns, "agent");
    expect(plain).toBe("sample-mt5-master-not-real");
    expect(getKmsAudit().filter((e) => e.op === "Decrypt" && e.identity === "agent")).toHaveLength(1);
  });

  it("fingerprints ciphertext without revealing the secret", () => {
    const columns = encryptHostedSecret("another-sample", "web");
    const fp = fingerprintHostedCiphertext(columns.ciphertext);
    expect(fp).toMatch(/^[0-9a-f]{16}$/);
    expect(fp).not.toContain("sample");
  });
});
