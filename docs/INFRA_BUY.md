# Where to buy hosting and which third-party APIs you need

Practical buy list for MetalBasket. Keep `HOSTED_PLAN_ENABLED=false` until legal sign-off. Do not put live secrets in the repo — use a host secret manager.

## 1. Platform hosting (web + APIs + data)

Buy these first so the app can run for real users (self-install path).

| Layer | What to buy | Where (pick one) | Why |
| --- | --- | --- | --- |
| Web (Next.js) | Managed Node/Next host | **[Vercel](https://vercel.com)** (SPEC default) or Railway | `apps/web`, Auth.js, dashboards |
| Ingest API | Always-on container/VM | **[Fly.io](https://fly.io)** or **[Railway](https://railway.app)** | `apps/ingest` Fastify; isolate from web |
| Orchestrator | Same as ingest (small service) | Fly.io / Railway | `apps/orchestrator` on `:4100` |
| Postgres | Managed Postgres + PITR | **[Neon](https://neon.tech)** or **[Supabase](https://supabase.com)** | Prisma; enable PITR before launch |
| Redis | Managed Redis | **[Upstash](https://upstash.com)** (SPEC) or Redis Cloud | Rate limits, presence, SSE fan-out |
| Secrets | Secret store | Vercel/Railway env + optional **Doppler** / cloud SM | Never commit live keys |
| DNS + TLS | Domain + HTTPS | Your registrar + host TLS | `NEXT_PUBLIC_APP_URL`, `INGEST_PUBLIC_URL` |
| Uptime | External ping | **[Better Stack](https://betterstack.com)** or UptimeRobot | Hit `/api/healthz` and ingest `/healthz` |

**Sizing (start small):** 1 web project, 1 ingest service, 1 Postgres, 1 Redis. Scale ingest separately when EA heartbeat volume grows.

## 2. Windows fleet (hosted plan only — after legal)

SPEC: Windows Server 2022, ~8 vCPU / 32 GB / 256 GB SSD, region with **lowest MT5 ping** to PU Prime (measure `TERMINAL_PING_LAST` from 3 regions; do not assume).

| Need | What to buy | Where | Notes |
| --- | --- | --- | --- |
| Host VMs | Windows Server 2022 | **AWS EC2** (e.g. `eu-central-1` / near broker), **Azure** Windows VMs, or **GCP** Windows | Start **2 hosts** (N+1 spare). Confirm region with ping test |
| Golden image | Packer build | Your cloud account | Use `infra/packer/` after installing MT5 `/portable` |
| KMS | Envelope master key | **AWS KMS**, **Azure Key Vault**, or **GCP Cloud KMS** | Replace local `HOSTED_KMS_MASTER_KEY` shim |
| Bastion | Jump host + MFA + JIT | Same cloud (SSM/Bastion) | No inbound RDP from internet; record sessions |
| Disk encryption | BitLocker / cloud disk encryption | Provider default + BitLocker in guest | Instance folders on encrypted volume |

**Do not buy Windows fleet until counsel signs off hosted.** Self-install users run MT5 on their own PC/VPS.

**Subscriber VPS (optional referral tip, not our fleet):** any reputable Windows VPS near the broker (ForexVPS, Beeks, AWS Lightsail Windows, etc.). We do not hold their passwords on self-install.

## 3. Third-party APIs and accounts (required vs optional)

### Required for a real self-install launch

| Service | Sign up | Env / setting | Used for |
| --- | --- | --- | --- |
| **Stripe** | [dashboard.stripe.com](https://dashboard.stripe.com) — request approval for this product category first | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, AppSetting `STRIPE_PRICE_ID` / later `STRIPE_HOSTING_PRICE_ID` | One-time access fee Checkout; later hosting subscriptions |
| **Gmail SMTP** (temporary) | Gmail account with 2-Step Verification and an app password | `EMAIL_TRANSPORT=smtp`, `SMTP_USER`, `SMTP_PASS`; host defaults to `smtp.gmail.com:587` | Magic-link email until Resend is set |
| **Resend** | [resend.com](https://resend.com) | `RESEND_API_KEY`, `EMAIL_FROM`; set `EMAIL_TRANSPORT=resend` | Magic-link + transactional email |
| **Google OAuth** | [Google Cloud Console](https://console.cloud.google.com/) OAuth client | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | “Continue with Google” |
| **Auth secret** | Generate yourself (32+ chars) | `AUTH_SECRET`, `AUTH_URL` | Auth.js sessions |
| **App encryption key** | Generate 32-byte hex | `APP_ENCRYPTION_KEY`, `APP_ENCRYPTION_KEY_ID` | Device/TOTP secrets at rest |
| **PU Prime IB** | Broker IB / partner desk | Admin Referral settings (URL, IB code, disclosure) | Free referral path — **not an HTTP API**; CSV IB client import |

### Required if you accept USDT

| Service | Sign up | Env | Used for |
| --- | --- | --- | --- |
| **TronGrid** (or equivalent TRC-20 explorer) | [trongrid.io](https://www.trongrid.io/) | `TRONGRID_API_KEY`, `USDT_EXPLORER_API_KEY` | Confirm USDT TRC-20 transfers |
| Your USDT wallet | Self-custody or exchange deposit address | AppSetting `USDT_WALLET_ADDRESS` | Receive payments (counsel on VASP) |

### Strongly recommended ops

| Service | Sign up | Env | Used for |
| --- | --- | --- | --- |
| **Sentry** | [sentry.io](https://sentry.io) | `SENTRY_DSN`, `SENTRY_ENVIRONMENT` | Error tracking (empty/dummy disables send) |
| **Telegram Bot API** | [@BotFather](https://t.me/BotFather) (free) + your signals supergroup | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_SIGNALS_GROUP_ID`, `TELEGRAM_WEBHOOK_SECRET` | DM alerts + group invites/kicks on expiry; webhook → `/api/telegram/webhook` — `docs/TELEGRAM.md` |

### Hosted-only (later)

| Service | When | Notes |
| --- | --- | --- |
| Cloud **KMS** | Before enabling hosted | Agent identity decrypt-only |
| Stripe **Billing** / Customer Portal | Hosted subscriptions | `subscription` mode + hosting price id |
| mTLS cert issuer | Host agents ↔ orchestrator | Short-lived host certs |

### Explicitly not required

| Idea | Why not |
| --- | --- |
| Third-party “cloud MT5 API” (SPEC option C) | Rejected for v1 — we use subscriber terminal or our Windows hosts |
| MetaQuotes / broker trading API on our servers | Platform must not place trades; EA talks to the broker only |

## 4. Broker / MetaTrader (your machine, not a SaaS API)

| Item | Where | Notes |
| --- | --- | --- |
| MetaTrader 5 + MetaEditor | From PU Prime (or your broker) download | Needed to **compile** `mql5/` EAs — gap today |
| PU Prime demo/live accounts | Through your IB referral link | Forward-test evidence |
| Windows PC or temporary Windows cloud desktop | Any | Compile + screenshot real setup illustrations |

## 5. Suggested purchase order

1. Domain + Neon/Supabase Postgres + Upstash Redis  
2. Vercel (web) + Fly/Railway (ingest)  
3. Resend + Google OAuth + Stripe **test** mode (then apply for live approval)  
4. Sentry + uptime monitor  
5. PU Prime IB paperwork + counsel (`docs/LEGAL_REVIEW.md`)  
6. Only after legal: Windows hosts + KMS + hosted Stripe price  

## 6. Env checklist

Copy `.env.example`. Replace every `dummy` value in the host secret manager before production. Leave `HOSTED_PLAN_ENABLED=false` until `docs/HOSTED_DOD.md` Open rows and legal sign-off are closed.
