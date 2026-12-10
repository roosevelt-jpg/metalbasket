# Security checklist (Session 17)

Tick only with evidence. `HOSTED_PLAN_ENABLED` stays false.

| Item | Status | Evidence |
| --- | --- | --- |
| Security headers: CSP, HSTS, X-Frame-Options DENY | Done | Middleware CSP with per-request nonce + `strict-dynamic`; vitest; response headers on `/` |
| Script CSP without `'unsafe-inline'` | Done | `securityHeaders(nonce)` omits script `'unsafe-inline'`; root layout reads `x-nonce` so Next attaches it |
| Rate limits on auth (5 / 10 min) | Done | `AUTH_LIMIT` in `apps/web/src/server/rate-limit.ts` |
| Rate limits on support (10 / 10 min) | Done | Applied in `support-actions.ts` |
| Device and TOTP secrets encrypted AES-256-GCM | Done | `packages/shared/src/crypto.ts` + crypto tests |
| Pairing codes stored as SHA-256 only | Done | `hashPairingCode` |
| No MT5 password input in the web app | Done | `password-scan.test.ts` |
| Hosted credential column is ciphertext only | Done | Prisma `HostedCredential` + `packages/shared/src/kms.ts`; web encrypt / agent-only decrypt; fake-agent round-trip |
| Sentry packages installed; no call when DSN empty/dummy | Done | `@sentry/nextjs`, `@sentry/node`; `enabled: false` without a real DSN |
| Sentry beforeSend redacts secrets | Done | `scrubSentryEvent` in `@metalbasket/shared`; wired in web + ingest |
| Daily DB backup script | Done | `scripts/backup-db.sh` |
| Restore dry-run script | Done | `scripts/restore-db-dry-run.sh` |
| PITR readiness check | Done | `scripts/check-postgres-pitr.sh` (launch still needs managed PITR) |
| Ingest load test 1,000 terminals, p95 under 200 ms | Done | `apps/ingest/src/load.test.ts` |
| Redis replay path tested | Done | `apps/ingest/src/redis.test.ts` (SET NX + heartbeat 409) |
| `/healthz` on web and ingest | Done | `/api/healthz`, ingest `/healthz` |
| CSRF on mutations | Done | Next.js Server Actions origin check |
| Prisma parameterised queries only | Done | No raw SQL with string concat for user input |
| Lockfile committed | Done | `pnpm-lock.yaml` |
| `pnpm audit` in CI | Done | CI step (see workflow) |
| No live Stripe / chain / Resend calls with dummy keys | Done | Existing guards |

## Remaining out of scope

- Sessions 19–22 hosted scaffolding is flag-gated; run `./scripts/scan-credential-leaks.sh`. Real Windows fleet, external pen test, and legal sign-off remain open (`docs/HOSTED_DOD.md`). `HOSTED_PLAN_ENABLED` stays false.
- Managed Postgres PITR must be switched on in the production provider before launch; local archive_mode may stay off.
