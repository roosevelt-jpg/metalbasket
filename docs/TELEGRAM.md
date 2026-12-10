# Telegram bot — scalp alerts + subscribe flow

Subscribers link Telegram so MetalBasket can push live scalp updates (signals, basket open/close, fills, guards). The dashboard overview also shows a **daily P&L calendar** from `DailyStat` (account-level rows where `metal` is null).

## Subscribe flow

1. User opens **App → Telegram** (or Notifications → Manage Telegram).
2. App creates a one-time `telegramLinkCode` (30 minutes).
3. Deep link: `https://t.me/<TELEGRAM_BOT_USERNAME>?start=<code>`.
4. Bot receives `/start <code>` on webhook `POST /api/telegram/webhook`.
5. Chat id is stored on `User`; preferences under Notifications control which event types send.

## Env

| Variable | Purpose |
| --- | --- |
| `TELEGRAM_BOT_TOKEN` | From [@BotFather](https://t.me/BotFather). Dummy/missing → dry-run (console + `TELEGRAM` notification row) |
| `TELEGRAM_BOT_USERNAME` | Bot username without `@` (default `MetalBasketBot`) |
| `TELEGRAM_WEBHOOK_SECRET` | Optional; sent as `secret_token` when setting webhook; checked via `X-Telegram-Bot-Api-Secret-Token` |

## Set webhook (production)

```bash
curl -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook" \
  -H 'content-type: application/json' \
  -d "{\"url\":\"https://YOUR_DOMAIN/api/telegram/webhook\",\"secret_token\":\"${TELEGRAM_WEBHOOK_SECRET}\"}"
```

Buy / create the bot via **BotFather** (free). See `docs/INFRA_BUY.md`.

## Events pushed by default

`SIGNAL_SCORED`, `BASKET_OPENED`, `POSITION_FILLED`, `POSITION_ADDED`, `BASKET_CLOSED`, `GUARD_TRIPPED`, `HALTED`, `ENTRY_BLOCKED`, plus account offline / degraded / announcements when prefs allow.

Ingest calls `dispatchTradeEventToTelegram` after each new `TradeEvent`.

## Daily P&L calendar

`loadDailyPnlCalendar` aggregates `DailyStat` for the user’s accounts for a UTC month. Overview: `/app?year=YYYY&month=M`. Seeded demo rows are labelled **Sample data**.
