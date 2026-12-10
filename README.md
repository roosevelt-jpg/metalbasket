# MetalBasket

Gold and silver Expert Advisor subscriber platform. The EA (not in this pass) runs on the subscriber's own MT5 terminal. This repository is the web app, ingest API, shared types and database.

`HOSTED_PLAN_ENABLED` stays `false`. The platform does not place trades and does not store MT5 passwords.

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

Web: `http://127.0.0.1:3000`. Ingest: `http://127.0.0.1:4000/healthz`.

## Sample data

The seed creates one admin and three subscribers in different journey states, plus demo telemetry. The dashboard labels that telemetry as sample data. It is not a live account and not a performance claim.
