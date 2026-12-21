# Telegram bot — scalp alerts + signals group + subscribe flow

Subscribers link Telegram so MetalBasket can push live scalp updates (signals, basket open/close, fills, guards). From the same dashboard they join the **signals group**. When access/subscription expires they are **kicked from the group** and the **bot stops new entries** (PAUSE + expired lease). The overview also shows a **daily P&L calendar** from `DailyStat` (account-level rows where `metal` is null).

## Subscribe flow

1. User opens **App → Telegram** (or Notifications → Manage Telegram).
2. App creates a one-time `telegramLinkCode` (30 minutes).
3. Deep link: `https://t.me/<TELEGRAM_BOT_USERNAME>?start=<code>`.
4. Bot receives `/start <code>` on webhook `POST /api/telegram/webhook`.
5. Chat id is stored on `User`; preferences under Notifications control which event types send.
6. With active access, **Get group invite** creates a one-time `createChatInviteLink` (or dry-run link).
7. Webhook `chat_member` updates (or **I joined the group**) set `telegramInGroup`.

## Expiry → kick + stop bot

| Trigger | Effect |
| --- | --- |
| Hosting grace end / safe-stop | `PAUSE` all metals, suspend hosting, kick group, set `accessExpiresAt` |
| Immediate hosting cancel | Same as safe-stop, then `CANCELLED` |
| `user.accessExpiresAt` past | `pnpm jobs:access-expiry` → kick + pause |
| Admin suspend | Revoke devices + kick + pause |

Open baskets are **not** force-closed; broker stops remain. Heartbeat lease expires immediately when access is inactive (`buildControlEnvelope`).

## Env

| Variable | Purpose |
| --- | --- |
| `TELEGRAM_BOT_TOKEN` | From [@BotFather](https://t.me/BotFather). Dummy/missing → dry-run (console + `TELEGRAM` notification row) |
| `TELEGRAM_BOT_USERNAME` | Bot username without `@` (default `MetalBasketBot`) |
| `TELEGRAM_WEBHOOK_SECRET` | Required for webhook updates; sent as `secret_token` when setting webhook; checked via `X-Telegram-Bot-Api-Secret-Token`. Missing or dummy values reject the webhook |
| `TELEGRAM_SIGNALS_GROUP_ID` | Supergroup chat id; bot must be admin (invite users + ban). Empty → dry-run invites/kicks |

## Set webhook (production)

```bash
curl -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook" \
  -H 'content-type: application/json' \
  -d "{\"url\":\"https://YOUR_DOMAIN/api/telegram/webhook\",\"secret_token\":\"${TELEGRAM_WEBHOOK_SECRET}\",\"allowed_updates\":[\"message\",\"chat_member\"]}"
```

Cron: `pnpm jobs:access-expiry` (hourly recommended).

Buy / create the bot via **BotFather** (free); add the bot as admin of your signals group. See `docs/INFRA_BUY.md`.

## Events pushed by default

`SIGNAL_SCORED`, `BASKET_OPENED`, `POSITION_FILLED`, `POSITION_ADDED`, `BASKET_CLOSED`, `GUARD_TRIPPED`, `HALTED`, `ENTRY_BLOCKED`, plus account offline / degraded / announcements when prefs allow.

Ingest calls `dispatchTradeEventToTelegram` after each new `TradeEvent`.

## Daily P&L calendar

`loadDailyPnlCalendar` aggregates `DailyStat` for the user’s accounts for a UTC month. Overview: `/app?year=YYYY&month=M`. Seeded demo rows are labelled **Sample data**.
