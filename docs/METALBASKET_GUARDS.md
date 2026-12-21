# Account guard and exposure (Session 11)

`HOSTED_PLAN_ENABLED` stays false. No live OrderSend from this cloud agent. MetaEditor compile unverified.

## Modules

| File | Role |
| --- | --- |
| `AccountGuard.mqh` | OK / ENTRY_LOCK / CLOSE_ALL_LOCK / HALTED |
| `ExposureCap.mqh` | Combined risk + notional, MaxConcurrentBaskets, correlation |
| `Calendar.mqh` | News blackout, rollover, Friday/weekend flat; silver Asia + wider news/rollover |
| `Volatility.mqh` | ATR percentile → AutoVolatileRegime tighten / `VOL_REGIME` block |
| `PnL.mqh` | Bot daily P&L = realized deals + open floating for gold/silver magics |
| `NewsFeed.mqh` | High-impact USD via MT5 Calendar API and optional Forex Factory JSON; `UseNewsFilter` fail-closed on live |
| `RefPrice.mqh` | Broker vs reference mid; `REF_PRICE_DRIFT` / live `REF_PRICE_FEED`; entries only |
| `Risk.mqh` | Confidence sizing; volume rounded down; never above budget |
| `Signals.mqh` | 0–100 score components (not a win probability) |
| `Execution.mqh` | Entry latency marks + event append helper |

## Tests

```bash
pnpm --filter @metalbasket/mql5 test
```

`sim/guards.test.ts` covers daily loss/profit locks, peak DD halt + reset, day roll unlock, max baskets, opposite block, cap reduce, news/rollover/weekend, **silver Asia / wider silver news+rollover**, **bot daily P&L sum → ACCOUNT_DAILY_LOSS**, **USD news feed + NEWS_FEED fail-closed**, **sample Forex Factory merge**, **reference-price drift / live feed fail-closed**, score composition, confidence never above `MaxBasketRiskPct`, latency p95 fixture &lt; 1000 ms.

## Gaps

- Live `OrderSend` / broker fills not exercised here.
- Terminal Calendar API still needs a live MT5 build to confirm `CalendarValueHistory` against a broker's calendar DB (tester soft-fails when the feed is missing).
