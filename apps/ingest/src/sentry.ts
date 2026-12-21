import { scrubSentryEvent } from "@metalbasket/shared";
import * as Sentry from "@sentry/node";

export function sentryEnabled(): boolean {
  const dsn = process.env.SENTRY_DSN ?? "";
  return dsn.length > 0 && !dsn.includes("dummy");
}

export async function captureException(error: unknown, context?: Record<string, unknown>): Promise<void> {
  const safeContext = context ? scrubSentryEvent(context) : undefined;
  if (!sentryEnabled()) {
    console.error("[sentry-disabled]", safeContext ?? {}, error instanceof Error ? error.message : error);
    return;
  }
  Sentry.captureException(error, { extra: safeContext });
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
    beforeSend(event) {
      return scrubSentryEvent(event as unknown as Record<string, unknown>) as unknown as typeof event;
    },
  });
}
