# Operations runbooks

`HOSTED_PLAN_ENABLED` stays false. No live trades from the platform.

## Kill switch

1. Sign in as admin with TOTP.
2. Open `/admin`.
3. Enter a reason and press **Pause all bots**.
4. Confirm the red banner and an audit row (`KILL_SWITCH`).
5. The next EA heartbeat envelope has `runState.fleetPaused: true`.
6. Release the same way with a reason. Audit again.

### Platform dry-run (no EA required)

```bash
pnpm --filter @metalbasket/db test
```

Confirm the kill-switch unit tests pass (`setKillSwitch` writes FleetControl and an audit row; control envelopes expose `fleetPaused`). EA acknowledgement on a live demo terminal remains blocked until sessions 9–12.

## Maintenance mode

Set `MAINTENANCE_MODE` to `true` in Admin → App settings (or `MAINTENANCE_MODE=true` in the web env). Users see the maintenance screen; `/admin`, `/login`, `/2fa`, `/support`, `/api/healthz` and `/api/auth/*` stay reachable. EAs keep trading on the terminal.

## Ingest outage

1. Check `GET http://127.0.0.1:4000/healthz` and `GET http://127.0.0.1:3000/api/healthz`.
2. Check Postgres and Redis: `pg_isready`, `redis-cli ping`.
3. Restart ingest: `pnpm --filter @metalbasket/ingest dev`.
4. Users will see Offline after five minutes; the offline detector sends at most one alert per account per six hours.
5. When ingest returns, heartbeats resume; events are accepted with idempotent `eventId`s.

## Bad EA release rollback

1. Stop distributing the new EA build (download URLs / checksum page).
2. Tell users to reinstall the previous checksummed build from the setup guide.
3. Kill switch if the bad build misbehaves on entries.
4. Record the incident in the audit log and a support announcement.

## Data breach response

1. Rotate `APP_ENCRYPTION_KEY` / `APP_ENCRYPTION_KEY_ID` and `AUTH_SECRET` in the host secret manager.
2. Revoke paired devices for affected users (`/admin/accounts/[id]`).
3. Force sign-out by invalidating sessions (delete `Session` rows for affected users).
4. Preserve audit logs. Do not delete evidence.
5. Notify affected users from Support. Do not ask for MT5 passwords.
6. Restore from the latest verified backup only if integrity is lost (`scripts/restore-db-dry-run.sh` first).

## Backups

```bash
./scripts/backup-db.sh
./scripts/restore-db-dry-run.sh
./scripts/check-postgres-pitr.sh
```

Dumps land in `backups/` (gitignored). Schedule `backup-db.sh` daily on the host.

Point-in-time recovery: before launch, enable continuous backup / PITR on the managed Postgres provider (RDS, Cloud SQL, or Neon). Locally, `check-postgres-pitr.sh` reports `wal_level` and `archive_mode`. Dump/restore covers day-level recovery; PITR covers the gap between dumps.

## Sentry

`@sentry/nextjs` and `@sentry/node` are installed. Leave `SENTRY_DSN` empty or `dummy` in local and CI so `enabled: false` and nothing is sent. Set a real DSN only in the host secret manager.

## Hosted host-loss drill (scaffold)

`HOSTED_PLAN_ENABLED` stays false. On a real fleet:

1. Confirm N+1 spare host is `HEALTHY` with free capacity.
2. Admin runs rehome (`rehomeInstancesAfterHostLoss`) from the failed host to the spare — or use Servers → Host detail Move once wired to UI.
3. Failed host becomes `UNHEALTHY`; instances get `MOVE` jobs on the spare.
4. Broker-side stops stay on the account; do not open the trading UI.
5. Verify Connected on the spare; record audit `HOST_LOSS_REHOME`.
6. Sim evidence: `pnpm --filter @metalbasket/db test -- fleet-ops.test.ts`.

## Bastion / break-glass

1. No inbound RDP from the internet. Use bastion + MFA + JIT only.
2. Record the session. Do not open MT5 trading UI; do not decrypt credentials.
3. Call `recordBreakGlass` (or equivalent admin action) with a reason.
4. Details: `docs/HOSTED_HARDENING.md`.

## Credential leak scan

```bash
./scripts/scan-credential-leaks.sh
```

## Launch prep

- Forward-test protocol: `docs/FORWARD_TEST.md`
- Launch gate status: `docs/LAUNCH_GATE.md`
- Hosted DoD: `docs/HOSTED_DOD.md`
- Counsel brief: `docs/LEGAL_REVIEW.md`
