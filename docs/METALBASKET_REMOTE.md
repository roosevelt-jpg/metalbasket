# Remote config, license, telemetry (Session 12)

| Module | Role |
| --- | --- |
| `RemoteConfig.mqh` | Verify inbox HMAC, version monotonicity, bounds clamp, pause, remote stop gate |
| `License.mqh` | Lease expiry blocks entries; tester ignores lease |
| `Telemetry.mqh` | Atomic `state.json`, append `events.jsonl` |
| `Dashboard.mqh` | Chart Comment panel v2 (gold / silver / guard / link / lease) |

## Tests

```bash
pnpm --filter @metalbasket/mql5 test
```

`sim/remote.test.ts`: good signature matches ingest canonical HMAC; bad signature rejected; replayed settings version rejected; out-of-bounds risk clamped/rejected; remote stop denied without `AllowRemoteStop`; nonce replay + stale command rejected; lease expiry; telemetry files; backend-down trading unchanged; dashboard text; **kill-switch `KILL_SWITCH_APPLIED` ack**.

## Gaps

- MetaEditor compile unverified.
- MQL inbox parser is best-effort string scan; full nested JSON parse can be hardened on a Windows build host.
- Chart object buttons (pause/close/halt) not drawn yet — text panel only.
