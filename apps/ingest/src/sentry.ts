type SentryLike = {
  captureException: (error: unknown, hint?: { extra?: Record<string, unknown> }) => void;
};

export function sentryEnabled(): boolean {
  const dsn = process.env.SENTRY_DSN ?? "";
  return dsn.length > 0 && !dsn.includes("dummy");
}

export async function captureException(error: unknown, context?: Record<string, unknown>): Promise<void> {
  if (!sentryEnabled()) {
    console.error("[sentry-disabled]", context ?? {}, error);
    return;
  }
  try {
    const Sentry = (await import(/* webpackIgnore: true */ "@sentry/node")) as SentryLike;
    Sentry.captureException(error, { extra: context });
  } catch {
    console.error("[sentry-import-failed]", error);
  }
}
