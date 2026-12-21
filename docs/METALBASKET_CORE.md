# MetalBasket core (Session 10)

Multi-symbol engine scaffolding: presets, hard limits, symbol resolver, per-metal state machines, `state.json` writer. Account guard / exposure / OrderSend are session 11. Remote config / lease verify are session 12.

`HOSTED_PLAN_ENABLED` stays false. No MT5 passwords. No live trades from this environment.

## Layout

```text
mql5/MQL5/Experts/MetalBasket/MetalBasket.mq5
mql5/MQL5/Include/MetalBasket/{Types,HardLimits,Config,SymbolResolver,MetalContext,Calendar,Volatility,PnL,NewsFeed,RefPrice}.mqh
mql5/presets/{gold,silver,both}_{conservative,balanced,aggressive}.set
mql5/presets/tester_{gold,silver,both}.set
mql5/docs/GOLD_BASKET_SPEC_v1.md
mql5/sim/core.ts + core.test.ts
```

## Tests

```bash
pnpm --filter @metalbasket/mql5 test
```

Covers both metals: presets under hard limits (incl. **volatile** for gold and silver), ATR regime overlay (`effectiveMetalPreset`), suffix resolution, independent state machines, confidence sizing shares.

### Volatile regime (gold + silver)

Both metals can spike. Profile `volatile` and/or `AutoVolatileRegime=true`:

| ATR percentile | Regime | Behaviour |
| --- | --- | --- |
| &lt; 10 | QUIET | Block new entries |
| 10–80 | NORMAL | Base profile |
| 80–95 | ELEVATED | Tighten toward volatile caps (never loosen) |
| &gt; 95 | EXTREME | Block new entries + volatile caps |

Open baskets still manage/exit. Presets: `presets/{gold,silver,both}_volatile.set`. Unvalidated demo starting points — not a performance claim.

## Compile

MetaEditor compile remains **unverified** here. On Windows:

```text
MetaEditor64.exe /compile:MQL5\Experts\MetalBasket\MetalBasket.mq5 /log
```
