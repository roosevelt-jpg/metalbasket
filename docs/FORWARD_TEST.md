# Demo forward test (Session 18)

`HOSTED_PLAN_ENABLED` stays false. No live trades from the platform. No real broker connection from this repo.

## Status

| Item | Status |
| --- | --- |
| Protocol and acceptance criteria | Done (this file) |
| Seeded / sample evidence tables | Present and labelled **Sample · not live demo** |
| Live 14+ day PU Prime demo on both metals | **Blocked** until sessions 10–12 (MetalBasket trading EA) ship and MetaEditor compile is verified; MetalLink sources + protocol sim are in `mql5/` (session 9) |
| News-day coverage | **Blocked** until EA runs on demo |
| `INTRABAR` vs `BAR_CLOSE` comparison | **Blocked** until EA |
| Entry latency p95 under 1,000 ms on demo VPS | **Blocked** until EA |

## Protocol (run after EA sessions 9–12)

1. Open at least three PU Prime **demo** accounts through the referral path (or fixtures), pair each with MetalLink.
2. Run both metals (`XAUUSD`, `XAGUSD`) for **14 calendar days** including at least one high-impact news window and one weekend flat.
3. Capture for each account: start equity, end equity, basket count, wins/losses, max drawdown, daily-loss hits, drawdown-halt hits, combined-cap skips, news blackouts, session-closed skips.
4. Confirm every position carried a broker-side stop; confirm no martingale / averaging down.
5. Run one `BAR_CLOSE` window and one `INTRABAR` window; record expectancy and latency separately.
6. Paste MetaEditor compile output, terminal journals, and `events.jsonl` excerpts into the Evidence appendix below.
7. Mark the live rows in this file Done only with those artefacts. Never relabel sample rows as live.

## Acceptance criteria

- [ ] Both metals complete at least one full cycle: signal → multi-ticket basket → target or stop → flat → cooldown → next signal
- [ ] News blackout, weekend flat, daily loss lock, drawdown halt, combined cap, and `MaxConcurrentBaskets=1` each observed once on demo
- [ ] Rejected-stop simulation closes and halts
- [ ] Backend down ≥ 1 hour (target 24 h before launch): trading unchanged locally; events drain in order afterwards
- [ ] Lease expiry blocks entries and keeps exits
- [ ] Entry latency p95 &lt; 1,000 ms on the demo VPS
- [ ] Sample banners remain on any UI charts that reuse forward-test exports

## Sample evidence (not live demo)

Hypothetical summary derived from seed telemetry so the report shape can be reviewed before the EA exists. **Do not treat as performance claims.**

| Account (sample) | Metal | Days | Baskets | Win rate | Max DD | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Demo · 51234567 | XAU | 14 | 28 | 57% | 1.8% | Sample · Hypothetical |
| Demo · 51234567 | XAG | 14 | 22 | 50% | 2.1% | Sample · Hypothetical |
| Demo · 51234568 | XAU | 14 | 31 | 52% | 2.4% | Sample · Hypothetical |
| Demo · 51234569 | Both | 14 | 40 | 55% | 2.0% | Sample · Hypothetical · news day included in seed narrative only |

### Sample cycle narrative (hypothetical)

1. Signal scored above threshold on gold; confidence sizing within `MaxBasketRiskPct`.
2. Basket opened with broker-side stops on each ticket.
3. Basket closed at target; account flat; cooldown started.
4. After cooldown, next fresh signal accepted.

## Gaps

- Real MetaEditor compile and PU Prime demo journals are absent until sessions 9–12.
- Hosted plan forward testing is out of scope while `HOSTED_PLAN_ENABLED` is false.
- Managed Postgres PITR and a real Sentry DSN remain launch-host concerns (see `docs/LAUNCH_GATE.md`).
