# MetalLink evidence (Session 9)

Asia/Dubai timestamps below are derived from the agent run clock.

## Protocol simulator vs ingest

```text
pnpm --filter @metalbasket/mql5 test
 ✓ sim/metallink.test.ts (2 tests)
   - matches ingest request MAC
   - pairs, heartbeats, writes inbox, ships events, and backs off on failure
```

Observed behaviour in the second test:

1. `POST /v1/ea/pair` with `PAIR-SIM-9` → `deviceId` + 64-char `deviceSecret` persisted to `device.json`.
2. Heartbeat from `state.json` → HTTP 200; `inbox.json` contains `lease` and `signature`.
3. One `BASKET_OPENED` event → `acceptedThroughSeq: 1`.
4. Bad device secret → heartbeat fails and backoff ≥ 20 s.

## MetaEditor

Not run in this environment. Compile status: **unverified**. Commands to run on a Windows MT5 host:

```text
MetaEditor64.exe /compile:MQL5\Experts\MetalBasket\MetalLink.mq5 /log
```

## Live demo terminal

Not run. Requires sessions 10–12 for MetalBasket `state.json` writers and a PU Prime demo chart with WebRequest allowlisted. Sample / simulator data only until then.

`HOSTED_PLAN_ENABLED` remains false. No MT5 passwords in MetalLink inputs or device files.
