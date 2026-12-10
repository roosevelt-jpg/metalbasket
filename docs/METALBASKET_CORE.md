# MetalBasket core (Session 10)

Multi-symbol engine scaffolding: presets, hard limits, symbol resolver, per-metal state machines, `state.json` writer. Account guard / exposure / OrderSend are session 11. Remote config / lease verify are session 12.

`HOSTED_PLAN_ENABLED` stays false. No MT5 passwords. No live trades from this environment.

## Layout

```text
mql5/MQL5/Experts/MetalBasket/MetalBasket.mq5
mql5/MQL5/Include/MetalBasket/{Types,HardLimits,Config,SymbolResolver,MetalContext}.mqh
mql5/presets/{gold,silver,both}_{conservative,balanced,aggressive}.set
mql5/presets/tester_{gold,silver,both}.set
mql5/docs/GOLD_BASKET_SPEC_v1.md
mql5/sim/core.ts + core.test.ts
```

## Tests

```bash
pnpm --filter @metalbasket/mql5 test
```

Covers both metals: presets under hard limits, suffix resolution, independent state machines, confidence sizing shares.

## Compile

MetaEditor compile remains **unverified** here. On Windows:

```text
MetaEditor64.exe /compile:MQL5\Experts\MetalBasket\MetalBasket.mq5 /log
```
