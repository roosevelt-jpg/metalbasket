import * as Sentry from "@sentry/node";

export function sentryEnabled(): boolean {
  const dsn = process.env.SENTRY_DSN ?? "";
  return dsn.length > 0 && !dsn.includes("dummy");
}

export async function captureException(error: unknown, context?: Record<string, unknown>): Promise<void> {
  if (!sentryEnabled()) {
    console.error("[sentry-disabled]", context ?? {}, error);
    return;
  }
  Sentry.captureException(error, { extra: context });
}

export function initIngestSentry(): void {
  if (!sentryEnabled()) {
    Sentry.init({ dsn: undefined, enabled: false });
    return;
  }
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.SENTRY_ENVIRONMENT ?? "development",
    tracesSampleRate: 0.1,
    enabled: true,
  });
}
