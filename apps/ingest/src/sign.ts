import { createHash, createHmac } from "node:crypto";

export function sha256(body: string): string {
  return createHash("sha256").update(body).digest("hex");
}

export function requestMac(secret: string, timestamp: string, method: string, path: string, body: string): string {
  return createHmac("sha256", secret).update(`${timestamp}\n${method}\n${path}\n${sha256(body)}`).digest("hex");
}

export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function signEnvelope(secret: string, envelope: Record<string, unknown>): string {
  return createHmac("sha256", secret).update(canonicalJson(envelope)).digest("hex");
}
