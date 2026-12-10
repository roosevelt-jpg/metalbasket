/**
 * Sentry wiring. Empty or dummy DSN means no network call.
 * Set a real SENTRY_DSN in the host secret manager for production, then add
 * `@sentry/nextjs`. Until then this adapter only logs locally.
 */
type SentryLike = {
  init: (options: { dsn?: string; tracesSampleRate?: number; enabled?: boolean }) => void;
  captureException: (error: unknown, hint?: { extra?: Record<string, unknown> }) => void;
};

export function sentryEnabled(): boolean {
  const dsn = process.env.SENTRY_DSN ?? "";
  return dsn.length > 0 && !dsn.includes("dummy");
}

async function loadSentry(): Promise<SentryLike | null> {
  if (!sentryEnabled()) return null;
  try {
    // Optional dependency: installed only when a real DSN is configured in prod.
    const mod = (await import(/* webpackIgnore: true */ "@sentry/nextjs")) as SentryLike;
    return mod;
  } catch {
    return null;
  }
}

export async function captureException(error: unknown, context?: Record<string, unknown>): Promise<void> {
  const Sentry = await loadSentry();
  if (!Sentry) {
    console.error("[sentry-disabled]", context ?? {}, error);
    return;
  }
  Sentry.captureException(error, { extra: context });
}

export async function initWebSentry(): Promise<void> {
  const Sentry = await loadSentry();
  if (!Sentry) return;
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    tracesSampleRate: 0.1,
    enabled: true,
  });
}
