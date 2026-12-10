/** Keys / patterns that must never leave the process via Sentry, logs, or backup dumps. */
const SENSITIVE_KEY =
  /^(password|passwd|pwd|secret|token|authorization|cookie|setcookie|xsignature|devicesecret|devicesecretenc|mt5password|investorpassword|masterpassword|apikey|privatekey|wrappeddatakey|ciphertext)$/i;

const SENSITIVE_FRAGMENT =
  /(password|passwd|secret|token|bearer\s+[a-z0-9._\-]+|sk_live_|sk_test_|whsec_|deviceSecret|x-signature)/i;

export const REDACTED = "[REDACTED]";

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY.test(key.replace(/[^a-zA-Z0-9]/g, ""));
}

export function redactSensitiveString(value: string): string {
  if (!value) return value;
  let out = value;
  // Authorization / bearer
  out = out.replace(/(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, `$1${REDACTED}`);
  // Common secret assignments in dumps / messages
  out = out.replace(
    /\b(password|passwd|pwd|secret|token|deviceSecret|api[_-]?key|private[_-]?key)\b\s*[:=]\s*["']?[^"'\s,;]+["']?/gi,
    (_m, key: string) => `${key}=${REDACTED}`,
  );
  // Stripe-looking keys
  out = out.replace(/\b(sk_live_|sk_test_|whsec_)[A-Za-z0-9]+/g, (_m, prefix: string) => `${prefix}${REDACTED}`);
  if (SENSITIVE_FRAGMENT.test(out) && out.length > 64 && !out.includes(REDACTED)) {
    // Long blobs that still look secret-ish
    return REDACTED;
  }
  return out;
}

export function redactDeep<T>(value: T, depth = 0): T {
  if (depth > 12) return REDACTED as T;
  if (value == null) return value;
  if (typeof value === "string") return redactSensitiveString(value) as T;
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.map((item) => redactDeep(item, depth + 1)) as T;
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveKey(key)) {
        out[key] = REDACTED;
      } else {
        out[key] = redactDeep(child, depth + 1);
      }
    }
    return out as T;
  }
  return value;
}

/** Sentry beforeSend-compatible scrubber. Returns null to drop (unused; we always scrub). */
export function scrubSentryEvent<T extends Record<string, unknown>>(event: T): T {
  return redactDeep(event);
}
