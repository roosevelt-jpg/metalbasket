# Known gaps (post sessions 1–22 + gap fixes)

Engineering scaffolding for SPEC sessions **1–22** is on `main`. Buy guide: **`docs/INFRA_BUY.md`**. `HOSTED_PLAN_ENABLED` stays **false**.

## Blocked outside this Linux environment

| Gap | Why blocked | Doc |
| --- | --- | --- |
| MetaEditor compile of MetalBasket / MetalLink | Needs Windows + MetaTrader 5 | `docs/METALLINK_EVIDENCE.md` |
| Live PU Prime demo forward-test journal | Needs compiled EA + demo terminals | `docs/FORWARD_TEST.md` |
| Real Windows host Packer image / broker login | Needs Windows builder + paid VMs | `docs/HOST_AGENT.md`, `docs/INFRA_BUY.md` |
| Provisioning &lt; 3 min measured on demo | Needs live host | `docs/HOSTED_DOD.md` |
| External penetration test | Needs engaged tester | `docs/HOSTED_HARDENING.md` |
| Written legal / IB / Stripe live approval | Counsel + vendor | `docs/LEGAL_REVIEW.md`, `docs/LAUNCH_GATE.md` |
| Real MT5 screenshots for setup guide | Needs Windows capture | Schematic SVGs shipped; replace under `apps/web/public/setup/` |

## Closed in-repo

| Item | Status |
| --- | --- |
| Hosting billing clock / USDT underpay / retention shred / degraded alerts | Done (sim) |
| Setup guide: 19 illustration assets + alt text (schematic SVGs) | Done |
| SUPPORT cannot change kill switch / referral / bounds / settings | Done (test) |
| Hosted password PUT gated 403 while flag false | Done |
| Daily retention shred cron entry | `pnpm jobs:retention-shred` |
| Credential leak scan | `./scripts/scan-credential-leaks.sh` |
| Infra + API buy list | `docs/INFRA_BUY.md` |
| Telegram subscribe + scalp push + daily P&L calendar | Done (dry-run without real bot token); `docs/TELEGRAM.md` |
| Telegram signals group join + kick on expiry + bot pause | Done (dry-run); `pnpm jobs:access-expiry` |
| Admin Stripe Payment Link + USDT wallet/QR/network checkout | Done; `docs/CHECKOUT.md` |
| Volatile regime presets for gold + silver (ATR overlay) | Done (sim + Config.mqh); `docs/METALBASKET_CORE.md` |
| AutoVolatileRegime wired in EA `OnTimer` | Done (`Volatility.mqh`); `d6fa0cd` |
| Dashboard MaxPositions + MinSignalScore | Done (account settings + seed bounds) |
| Silver Asia / wider rollover / news gates | Done (`Calendar.mqh` + `sim/guards.ts`) |
| Forward-test + Telegram/Stripe/USDT ops checklists | Done; `docs/FORWARD_TEST.md`, `docs/OPERATIONS.md` |
| Bot daily P&L into AccountGuard (not stubbed 0) | Done (`PnL.mqh` + sim `botDailyPnl`) |
| Economic calendar / high-impact USD news feed | Done (`NewsFeed.mqh` + `UseNewsFilter`; live MetaEditor confirm still open) |
| Full axe CI on key pages | Done (`pnpm --filter @metalbasket/web test:a11y`; shells + support form labels) |
| Sentry event redaction (beforeSend + shared scrubber) | Done (`packages/shared` `scrubSentryEvent`; web/ingest wired). Live DSN still ops. |
| Kill-switch ack event (sim + EA inbox) | Done (`KILL_SWITCH_APPLIED` in sim + MetalBasket inbox). Live terminal confirm still open. |
| Reference-price pause + news pause | Done (`RefPrice.mqh`, NewsFeed MT5 + Forex Factory JSON). Live feed confirm still open. `docs/SAFETY_GATES.md` |

## Still partial

| Item | Notes |
| --- | --- |
| Live Sentry DSN / backup sink sample against production | Ops after you buy Sentry; code scrubbers are in place |
| EA kill-switch ack on a real MetaEditor terminal | Needs Windows compile + paired MetalLink |
| Lighthouse color-contrast on real CSS | axe jsdom skips `color-contrast`; run Lighthouse on a deployed preview for AA contrast |

## Your next purchases (short)

See **`docs/INFRA_BUY.md`**. Short version: Vercel + Fly/Railway + Neon + Upstash + Resend + Google OAuth + Stripe (test→live) + Sentry + Telegram BotFather; Windows fleet + KMS only after legal for hosted.
