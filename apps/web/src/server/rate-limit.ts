const hits = new Map<string, number[]>();

export function allow(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function resetRateLimits(): void {
  hits.clear();
}

/** Auth: 5 per 10 minutes. Support tickets: 10 per 10 minutes. */
export const AUTH_LIMIT = { limit: 5, windowMs: 10 * 60 * 1000 } as const;
export const SUPPORT_LIMIT = { limit: 10, windowMs: 10 * 60 * 1000 } as const;
