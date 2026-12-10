# Telemetry schema (MetalLink ↔ ingest)

Canonical request MAC (after pairing):

```text
X-Signature = hex(HMAC-SHA256(deviceSecret, timestamp + "\n" + METHOD + "\n" + path + "\n" + sha256(body)))
```

Headers: `X-Device-Id`, `X-Timestamp` (unix seconds), `X-Signature`. Clock skew limit 300 s.

## Pairing `POST /v1/ea/pair`

Request: `{ pairingCode, mt5Login, mt5Server, accountType, eaVersion, linkVersion, terminalBuild }`  
Response: `{ deviceId, deviceSecret }` (secret shown once). No MT5 password fields.

## Heartbeat `POST /v1/ea/heartbeat`

Minimum fields accepted by ingest today:

```json
{
  "eaTime": "2026-12-10T17:40:12.000Z",
  "account": { "login": "51234567", "equity": 10184.2, "balance": 10141.6 },
  "guard": { "state": "OK" },
  "metals": [
    { "metal": "XAU", "state": "MANAGING" },
    { "metal": "XAG", "state": "COOLDOWN" }
  ]
}
```

Full dashboard-oriented snapshot (MetalBasket session 10+) may add symbol, positions, settings, versions — see SPEC.md. Ingest schemas will widen as those fields land.

Response control envelope includes `serverTime`, `lease`, `runState`, `settings`, optional `command`, and `signature`.

## Events `POST /v1/ea/events`

```json
{
  "events": [
    { "eventId": "evt-1", "seq": 1, "type": "BASKET_OPENED", "eaTime": "2026-12-10T17:40:12.000Z", "data": {} }
  ]
}
```

Max 200 events per request. Duplicates ignored. Response `{ acceptedThroughSeq }`.

## Files on the terminal (Common/Files)

```text
MetalBasket/<login>/device.json
MetalBasket/<login>/<magic>/state.json     (written by MetalBasket)
MetalBasket/<login>/<magic>/events.jsonl   (written by MetalBasket)
MetalBasket/<login>/<magic>/inbox.json     (written by MetalLink)
```
