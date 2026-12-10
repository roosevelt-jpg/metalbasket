/**
 * Envelope encryption for HostedCredential.
 * Web may encrypt; only the host-agent identity may decrypt (local KMS shim).
 * HOSTED_PLAN_ENABLED stays false — scaffolding for session 19 only.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export type KmsIdentity = "web" | "agent";

/** Matches Prisma HostedCredential columns (no plaintext anywhere). */
export type HostedEnvelopeColumns = {
  ciphertext: string;
  wrappedDataKey: string;
  kmsKeyId: string;
};

type PackedParts = { iv: string; tag: string; body: string };

function masterKey(): Buffer {
  const hex = process.env.HOSTED_KMS_MASTER_KEY ?? process.env.APP_ENCRYPTION_KEY;
  if (!hex || !/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error("HOSTED_KMS_MASTER_KEY or APP_ENCRYPTION_KEY must be 64 hex chars");
  }
  return Buffer.from(hex, "hex");
}

function kmsKeyId(): string {
  return process.env.HOSTED_KMS_KEY_ID ?? "local-kms-dev-1";
}

function pack(parts: PackedParts): string {
  return `${parts.iv}.${parts.tag}.${parts.body}`;
}

function unpack(packed: string, label: string): PackedParts {
  const [iv, tag, body] = packed.split(".");
  if (!iv || !tag || !body) throw new Error(`${label} is malformed`);
  return { iv, tag, body };
}

/** Local KMS audit log (never contains plaintext). */
const kmsAudit: { at: string; identity: KmsIdentity; op: "Encrypt" | "Decrypt"; keyId: string }[] = [];

export function getKmsAudit() {
  return [...kmsAudit];
}

export function clearKmsAudit() {
  kmsAudit.length = 0;
}

export function encryptHostedSecret(plain: string, identity: KmsIdentity = "web"): HostedEnvelopeColumns {
  if (identity !== "web" && identity !== "agent") {
    throw new Error("Unknown KMS identity");
  }
  const dataKey = randomBytes(32);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", dataKey, iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  const wrapIv = randomBytes(12);
  const wrap = createCipheriv("aes-256-gcm", masterKey(), wrapIv);
  const wrapped = Buffer.concat([wrap.update(dataKey), wrap.final()]);
  const wrapTag = wrap.getAuthTag();

  const keyId = kmsKeyId();
  kmsAudit.push({ at: new Date().toISOString(), identity, op: "Encrypt", keyId });

  return {
    ciphertext: pack({
      iv: iv.toString("base64url"),
      tag: tag.toString("base64url"),
      body: ciphertext.toString("base64url"),
    }),
    wrappedDataKey: pack({
      iv: wrapIv.toString("base64url"),
      tag: wrapTag.toString("base64url"),
      body: wrapped.toString("base64url"),
    }),
    kmsKeyId: keyId,
  };
}

export function decryptHostedSecret(envelope: HostedEnvelopeColumns, identity: KmsIdentity): string {
  if (identity !== "agent") {
    throw new Error("Decrypt denied: only host-agent identity may unwrap hosted credentials");
  }
  kmsAudit.push({
    at: new Date().toISOString(),
    identity,
    op: "Decrypt",
    keyId: envelope.kmsKeyId,
  });

  const wrapped = unpack(envelope.wrappedDataKey, "wrappedDataKey");
  const unwrap = createDecipheriv("aes-256-gcm", masterKey(), Buffer.from(wrapped.iv, "base64url"));
  unwrap.setAuthTag(Buffer.from(wrapped.tag, "base64url"));
  const dataKey = Buffer.concat([
    unwrap.update(Buffer.from(wrapped.body, "base64url")),
    unwrap.final(),
  ]);

  const ct = unpack(envelope.ciphertext, "ciphertext");
  const decipher = createDecipheriv("aes-256-gcm", dataKey, Buffer.from(ct.iv, "base64url"));
  decipher.setAuthTag(Buffer.from(ct.tag, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(ct.body, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

/** Fingerprint for logs — never the secret. */
export function fingerprintHostedCiphertext(ciphertext: string): string {
  return createHash("sha256").update(ciphertext).digest("hex").slice(0, 16);
}
