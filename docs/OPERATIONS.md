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

Confirm the kill-switch unit tests pass (`setKillSwitch` writes FleetControl and an audit row; control envelopes expose `fleetPaused`). The EA/sim writes a one-shot `KILL_SWITCH_APPLIED` event when fleet pause first lands. Live MetaEditor acknowledgement remains blocked until a Windows compile.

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

`@sentry/nextjs` and `@sentry/node` are installed. Leave `SENTRY_DSN` empty or `dummy` in local and CI so `enabled: false` and nothing is sent. Set a real DSN only in the host secret manager. When enabled, `beforeSend` runs `scrubSentryEvent` from `@metalbasket/shared` so device secrets, signatures, passwords and similar keys are replaced with `[REDACTED]` before leave.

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

## Access & Telegram ops checklist

Dry-run friendly. Do not paste real bot tokens, Stripe secrets, or wallet keys into git or chat.

### Telegram (see `docs/TELEGRAM.md`)

| Step | Action | Done when |
| --- | --- | --- |
| 1 | Create bot via BotFather; set `TELEGRAM_BOT_TOKEN` + `TELEGRAM_BOT_USERNAME` in host env | Webhook dry-run logs or live `/start` links a user |
| 2 | Create signals supergroup; add bot as admin (invite + ban); set `TELEGRAM_SIGNALS_GROUP_ID` | **Get group invite** returns a real invite (not dry-run) |
| 3 | Set a real `TELEGRAM_WEBHOOK_SECRET`; `setWebhook` with `message` + `chat_member` | Webhook accepts updates only when the secret matches |
| 4 | Cron `pnpm jobs:access-expiry` hourly | Expired users kicked + bots PAUSE |
| 5 | Dashboard: Telegram link → join group → overview daily P&L calendar | Calendar shows `DailyStat` (sample rows labelled) |

### Stripe Payment Link + USDT (see `docs/CHECKOUT.md`)

| Step | Action | Done when |
| --- | --- | --- |
| 1 | Admin → Settings: set `PAID_PRICE_USD`, `STRIPE_PAYMENT_LINK` | Checkout shows Card option with your link |
| 2 | Configure Stripe webhook for `checkout.session.completed` (or use Admin → Payments **Confirm**) | Account becomes `VERIFIED` + user `ACTIVE` |
| 3 | Set `USDT_WALLET_ADDRESS`, `USDT_NETWORK`, optional `USDT_WALLET_QR_URL` | Checkout shows network + QR |
| 4 | Subscriber pastes tx hash → staff confirms (or auto-verify) | Same activation as Stripe |
| 5 | Activated user follows setup guide → pairing code → EA lease | Heartbeat lease non-expired; sample banners remain on seed data |

### After activation smoke

1. Pause / Resume from dashboard issues a control command.
2. Kill switch still pauses the fleet (`/admin`).
3. Expiry path: set short `accessExpiresAt` on a test user → run `pnpm jobs:access-expiry` → expect kick + PAUSE, no force-close of open baskets.

## Launch prep

- Forward-test protocol: `docs/FORWARD_TEST.md`
- Launch gate status: `docs/LAUNCH_GATE.md`
- Hosted DoD: `docs/HOSTED_DOD.md`
- Counsel brief: `docs/LEGAL_REVIEW.md`
- Checkout: `docs/CHECKOUT.md`
- Telegram: `docs/TELEGRAM.md`
