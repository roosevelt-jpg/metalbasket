# Security checklist (Session 17)

Tick only with evidence. `HOSTED_PLAN_ENABLED` stays false.

| Item | Status | Evidence |
| --- | --- | --- |
| Security headers: CSP, HSTS, X-Frame-Options DENY | Done | `apps/web/src/lib/security-headers.ts`; vitest; response headers on `/` |
| Rate limits on auth (5 / 10 min) | Done | `AUTH_LIMIT` in `apps/web/src/server/rate-limit.ts` |
| Rate limits on support (10 / 10 min) | Done | Applied in `support-actions.ts` |
| Device and TOTP secrets encrypted AES-256-GCM | Done | `packages/shared/src/crypto.ts` + crypto tests |
| Pairing codes stored as SHA-256 only | Done | `hashPairingCode` |
| No MT5 password input in the web app | Done | `password-scan.test.ts` |
| Hosted credential column is ciphertext only | Done | Prisma `HostedCredential.ciphertext` (hosted plan off) |
| Sentry wiring, no call when DSN empty/dummy | Done | `apps/web/src/lib/sentry.ts`, `apps/ingest/src/sentry.ts` |
| Daily DB backup script | Done | `scripts/backup-db.sh` |
| Restore dry-run script | Done | `scripts/restore-db-dry-run.sh` |
| Ingest load test 1,000 terminals, p95 under 200 ms | Done | `apps/ingest/src/load.test.ts` |
| `/healthz` on web and ingest | Done | `/api/healthz`, ingest `/healthz` |
| CSRF on mutations | Done | Next.js Server Actions origin check |
| Prisma parameterised queries only | Done | No raw SQL with string concat for user input |
| Lockfile committed | Done | `pnpm-lock.yaml` |
| `pnpm audit` in CI | Done | CI step (see workflow) |
| No live Stripe / chain / Resend calls with dummy keys | Done | Existing guards; session 17 does not add live calls |

## Gaps

- Nonce-only CSP (drop `'unsafe-inline'` for scripts) needs Next script noncing wired end-to-end.
- Real Sentry DSN and `@sentry/nextjs` / `@sentry/node` packages are not installed until a host secret is present; the adapter no-ops without a DSN.
- Point-in-time recovery depends on the managed Postgres provider; the local script is dump/restore only.
- Redis replay path for ingest remains lightly covered outside the memory-store contract tests.
- MQL5 EA and hosted plan security items are out of scope until sessions 9–12 / 19–22.
