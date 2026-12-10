declare module "@sentry/node" {
  export function captureException(error: unknown, hint?: { extra?: Record<string, unknown> }): void;
}
