import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export function loadEncryptionKey(): { id: string; key: Buffer } {
  const hex = process.env.APP_ENCRYPTION_KEY;
  const id = process.env.APP_ENCRYPTION_KEY_ID ?? "dev-1";
  if (!hex || !/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error("APP_ENCRYPTION_KEY must be 32 bytes encoded as 64 hex characters");
  }
  return { id, key: Buffer.from(hex, "hex") };
}

export function encryptString(plain: string, keyMaterial = loadEncryptionKey()): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyMaterial.key, iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    keyMaterial.id,
    iv.toString("base64url"),
    tag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
}

export function decryptString(payload: string, keyMaterial = loadEncryptionKey()): string {
  const [id, ivPart, tagPart, dataPart] = payload.split(".");
  if (!id || !ivPart || !tagPart || !dataPart) {
    throw new Error("Encrypted payload is malformed");
  }
  if (id !== keyMaterial.id) {
    throw new Error(`Encryption key id ${id} does not match ${keyMaterial.id}`);
  }
  const decipher = createDecipheriv("aes-256-gcm", keyMaterial.key, Buffer.from(ivPart, "base64url"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(dataPart, "base64url")),
    decipher.final(),
  ]);
  return plain.toString("utf8");
}

export function hashPairingCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}
