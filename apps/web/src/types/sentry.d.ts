declare module "@sentry/nextjs" {
  export function init(options: { dsn?: string; tracesSampleRate?: number; enabled?: boolean }): void;
  export function captureException(error: unknown, hint?: { extra?: Record<string, unknown> }): void;
}
