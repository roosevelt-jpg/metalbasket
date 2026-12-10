# MetalLink (Session 9)

Companion EA that carries telemetry to ingest and writes the signed control envelope to `inbox.json`. Trading stays in MetalBasket (sessions 10–12). `HOSTED_PLAN_ENABLED` stays false.

## Inputs

| Input | Default | Notes |
| --- | --- | --- |
| `ApiBaseUrl` | `http://127.0.0.1:4000` | Must be allowlisted for WebRequest |
| `DeviceToken` | empty | One-time pairing code from the dashboard — not an MT5 password |
| `HeartbeatSeconds` | 10 | Reset after a successful beat |
| `TimeoutMs` | 3000 | WebRequest timeout |
| `BasketMagic` | 920001 | File path segment shared with MetalBasket |

## Behaviour

1. Disabled in Strategy Tester.
2. Loads `device.json` or pairs via `POST /v1/ea/pair`.
3. Every beat: read `state.json` (or a minimal fallback snapshot), `POST /v1/ea/heartbeat`, write `inbox.json`.
4. Ship pending `events.jsonl` lines via `POST /v1/ea/events`.
5. On failure: exponential backoff 10 → 20 → 40 → … → 300 s.
6. Rotate `events.jsonl` to `events.archive.jsonl` above 10,000 lines.

## Evidence

| Check | Status |
| --- | --- |
| Protocol sim pairs, heartbeats, inbox, events against ingest | `pnpm --filter @metalbasket/mql5 test` |
| MAC matches ingest `requestMac` | Same test |
| MetaEditor compile on Windows | **Unverified** in this environment |
| Live PU Prime demo terminal | **Blocked** until a Windows MT5 host runs the EX5 |

See `docs/METALLINK_EVIDENCE.md` for the latest command transcript.
