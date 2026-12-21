# MetalBasket

Gold and silver Expert Advisor subscriber platform. The EA (not in this pass) runs on the subscriber's own MT5 terminal. This repository is the web app, ingest API, shared types and database.

`HOSTED_PLAN_ENABLED` stays `false`. The platform does not place trades. Hosted credential scaffolding (session 19) stores envelope ciphertext only; there is no MT5 password UI while the flag is off. See `docs/HOSTED_ORCHESTRATOR.md`.

Read `SPEC.md` before changing behaviour. Copy `.env.example` to `.env` and use dummy values only.

## Scripts

```bash
pnpm install
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
pnpm build
pnpm typecheck
pnpm test
```

Web: `http://127.0.0.1:3000`. Ingest: `http://127.0.0.1:4000/healthz`. Orchestrator (scaffold): `http://127.0.0.1:4100/healthz`. Host agent runs in sim mode by default (`HOST_AGENT_SIM=1`). Web health: `http://127.0.0.1:3000/api/healthz`.

Security and ops: `docs/SECURITY_CHECKLIST.md`, `docs/OPERATIONS.md`. Launch prep: `docs/LAUNCH_GATE.md`, `docs/FORWARD_TEST.md`, `docs/LEGAL_REVIEW.md`. Hosted scaffold: `docs/HOSTED_ORCHESTRATOR.md`, `docs/HOST_AGENT.md`, `docs/HOSTED_UX.md`, `docs/HOSTED_HARDENING.md`, `docs/HOSTED_DOD.md`. Known gaps: `docs/GAPS.md`. Where to buy hosting/APIs: `docs/INFRA_BUY.md`. Telegram scalp alerts: `docs/TELEGRAM.md`. Access checkout (Stripe link + USDT): `docs/CHECKOUT.md`. Risk / trade authority: `docs/RISK.md`. Credential leak scan: `./scripts/scan-credential-leaks.sh`. EA tree: `mql5/` (`docs/METALLINK.md`, `docs/METALBASKET_CORE.md`, `docs/METALBASKET_GUARDS.md`, `docs/METALBASKET_REMOTE.md`, `docs/BACKEND_DOWN.md`). Packer stub: `infra/packer/`. Database dumps: `./scripts/backup-db.sh`. PITR check: `./scripts/check-postgres-pitr.sh`.

## Sample data

The seed creates one admin and three subscribers, plus demo telemetry. The dashboard labels that telemetry as sample data. It is not a live account and not a performance claim.

| Email | Role | State |
| --- | --- | --- |
| admin@metalbasket.example | Admin | TOTP enabled. Secret comes from `SEED_ADMIN_TOTP_SECRET` in local `.env` (copy `.env.example`; dummy placeholders only) |
| onboarding@metalbasket.example | User | Consented, no MT5 account yet |
| pending@metalbasket.example | User | MT5 login submitted, waiting for verification |
| demo@metalbasket.example | User | Verified demo account `51234567` with sample telemetry |

Sign-in uses a magic link. With `EMAIL_TRANSPORT=console` the link is printed in the web server log. `EMAIL_TRANSPORT=smtp` sends the link through SMTP, defaulting to Gmail at `smtp.gmail.com:587` with `SMTP_USER` and a Gmail app password in `SMTP_PASS`. Google sign-in is wired, and it needs a real client id before it can complete.
