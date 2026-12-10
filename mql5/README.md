# MetalBasket MQL5 tree (Session 9+)

```text
MQL5/Experts/MetalBasket/MetalLink.mq5
MQL5/Experts/MetalBasket/MetalBasket.mq5
MQL5/Include/MetalBasket/{Hmac,Json,LinkStore,LinkHttp,Types,HardLimits,Config,SymbolResolver,MetalContext,
  AccountGuard,ExposureCap,Calendar,Risk,Signals,Execution,RemoteConfig,License,Telemetry,Dashboard}.mqh
presets/   .set files for gold / silver / both (conservative|balanced|aggressive|volatile)
sim/       Node protocol + core + guard + remote unit tests
```



Copy the `MQL5` folder into a MetaTrader 5 data folder (or open this tree in MetaEditor). Allow the ingest URL under **Tools → Options → Expert Advisors → Allow WebRequest**.

MetalLink inputs: `ApiBaseUrl`, `DeviceToken` (pairing code only), `HeartbeatSeconds`, `TimeoutMs`, `BasketMagic`. It never accepts an MT5 password.

## Compile status

MetaEditor is not available in this cloud agent environment. Compilation on real MetaEditor is **unverified**. Protocol behaviour is covered by `pnpm --filter @metalbasket/mql5 test` against the Fastify ingest contract.

## Simulator

```bash
pnpm --filter @metalbasket/mql5 test
```
