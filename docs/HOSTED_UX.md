# Hosted UX and admin (Session 21)

`HOSTED_PLAN_ENABLED` stays **false**. This session scaffolds plan choice, connect steps, Device tab hosted panel, disconnect, Servers / Host detail, hosting billing helpers, and a Payments → Subscriptions tab. There is **no MT5 password input** in the web app while the flag is off (enforced by `password-scan` + `hosted-api` tests).

## User surfaces

| Route | Behaviour |
| --- | --- |
| `/app/accounts/[id]/hosted` | Four connect steps; Hosted plan button and authorisation checkbox disabled/gated; blocked continue action |
| `/app/accounts/[id]?tab=device` | Plan, instance status, billing summary, disconnect form (when a credential row exists) |
| `/app/billing` | Per-account hosting subscription + invoice list (scaffold) |

## Admin surfaces

| Route | Behaviour |
| --- | --- |
| `/admin/servers` | KPIs + host table (empty-state links Packer runbook) |
| `/admin/servers/[id]` | Instances + Jobs; Restart terminal creates audited `RESTART` job (no trading UI / no credentials) |
| `/admin/payments?tab=subscriptions` | Hosting MRR scaffold, grace extend (audited) |
| `/admin/fleet` | Plan column + host/instance when present |

## API

- `GET /api/accounts/:id/hosted` — status envelope (never password)
- `POST /api/accounts/:id/hosted` — **403** while flag false; would encrypt + consent when enabled
- `DELETE /api/accounts/:id/hosted` — disconnect / crypto-shred

## DB helpers (`packages/db/src/hosting.ts`)

`chooseRunPlan`, `connectHostedAccount` (gated), `ensureHostingSubscription`, `issueUsdtHostingInvoice`, `enterHostingGrace` / `extendHostingGrace`, `cancelHostingSubscription`, `applyHostingSafeStop`, `disconnectHostedAccount`, `loadHostedStatus`, `listHostsForAdmin`.

No live Stripe Checkout or chain calls — dummy keys stay unused (same rule as access payments).

## Known gaps

- Full staging journey with a live demo hosted terminal waits on Windows host (session 20 gap) + flag sign-off.
- Password field + step-up 2FA on connect ship only after `HOSTED_PLAN_ENABLED` may be true.
- Stripe Customer Portal / real subscription webhooks for hosting not wired to live Stripe.
