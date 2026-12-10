# Demo forward test

`HOSTED_PLAN_ENABLED` stays false. No live trades from the platform. No real broker connection from this repo.

## Status

| Item | Status |
| --- | --- |
| Protocol and acceptance criteria | Done (this file) |
| MetalBasket EA + MetalLink sources | In `mql5/` (sessions 10–12 + fine-tunes) |
| AutoVolatileRegime ATR overlay | Wired in EA `OnTimer` + `mql5/sim` |
| Silver Asia / wider rollover / news | Wired in `Calendar.mqh` + `sim/guards.ts` |
| Seeded / sample evidence tables | Present and labelled **Sample · not live demo** |
| Live 14+ day PU Prime demo on both metals | **Blocked** until MetaEditor compile on Windows + demo terminal |
| News-day coverage on a live demo | **Blocked** until EA runs on demo |
| `INTRABAR` vs `BAR_CLOSE` comparison | **Blocked** until EA on demo |
| Entry latency p95 under 1,000 ms on demo VPS | **Blocked** until EA on demo |

## Protocol (run on Windows + PU Prime demo)

1. Compile `MetalBasket.mq5` and `MetalLink.mq5` in MetaEditor; paste `/log` output into Evidence.
2. Open at least three PU Prime **demo** accounts; pair each with MetalLink via the dashboard pairing code.
3. Attach MetalBasket with `AllowLiveTrading=false`, `Profile=conservative` (or `volatile` for a spike window), `AutoVolatileRegime=true`, `EntryMode=BAR_CLOSE`.
4. Run both metals (`XAUUSD`, `XAGUSD`) for **14 calendar days** including at least one high-impact news window and one weekend flat.
5. Capture for each account: start equity, end equity, basket count, wins/losses, max drawdown, daily-loss hits, drawdown-halt hits, combined-cap skips, news blackouts, Asia-silver blocks, `VOL_REGIME` blocks, session-closed skips.
6. Confirm every position carried a broker-side stop; confirm no martingale / averaging down; adds only in profit up to `MaxPositions`.
7. Optionally run one `BAR_CLOSE` window and one `INTRABAR` window; record expectancy and latency separately.
8. Paste terminal journals and `events.jsonl` excerpts into the Evidence appendix below.
9. Mark live rows Done only with those artefacts. Never relabel sample rows as live.

## Acceptance criteria

- [ ] Both metals complete at least one full cycle: signal → multi-ticket basket → target or stop → flat → cooldown → next signal
- [ ] News blackout, weekend flat, daily loss lock, drawdown halt, combined cap, and `MaxConcurrentBaskets=1` each observed once on demo
- [ ] Silver Asia block (`ASIA_SILVER`) and/or wider silver rollover observed when UTC hour &lt; 7 or near 21:00 GMT
- [ ] Elevated ATR with `AutoVolatileRegime` tightens caps or sets `VOL_REGIME` (never loosens)
- [ ] Rejected-stop simulation closes and halts
- [ ] Backend down ≥ 1 hour (target 24 h before launch): trading unchanged locally; events drain in order afterwards
- [ ] Lease / access expiry blocks entries (PAUSE) and keeps exits; Telegram kick when configured
- [ ] Entry latency p95 &lt; 1,000 ms on the demo VPS
- [ ] Sample banners remain on any UI charts that reuse forward-test exports

## Sample evidence (not live demo)

Hypothetical summary derived from seed telemetry so the report shape can be reviewed before a live demo journal exists. **Do not treat as performance claims.**

| Account (sample) | Metal | Days | Baskets | Win rate | Max DD | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Demo · 51234567 | XAU | 14 | 28 | 57% | 1.8% | Sample · Hypothetical |
| Demo · 51234567 | XAG | 14 | 22 | 50% | 2.1% | Sample · Hypothetical |
| Demo · 51234568 | XAU | 14 | 31 | 52% | 2.4% | Sample · Hypothetical |
| Demo · 51234569 | Both | 14 | 40 | 55% | 2.0% | Sample · Hypothetical · news day included in seed narrative only |

### Sample cycle narrative (hypothetical)

1. Signal scored above `MinSignalScore` on gold; confidence sizing within `MaxBasketRiskPct`.
2. Basket opened with broker-side stops on each ticket; adds stayed in profit up to `MaxPositions`.
3. Basket closed at target; account flat; cooldown started.
4. After cooldown, next fresh signal accepted (or blocked by Asia/news/`VOL_REGIME` as logged).

## Gaps

- Real MetaEditor compile and PU Prime demo journals are absent until a Windows demo VPS run.
- Hosted plan forward testing is out of scope while `HOSTED_PLAN_ENABLED` is false.
- Managed Postgres PITR and a real Sentry DSN remain launch-host concerns (see `docs/LAUNCH_GATE.md`).
- Ops checklist for Telegram / Stripe / USDT: `docs/OPERATIONS.md` § Access & Telegram ops.
