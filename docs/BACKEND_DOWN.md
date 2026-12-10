# Backend-down behaviour (Session 12)

When MetalLink cannot reach ingest, or `inbox.json` goes stale:

1. **Trading continues** on compiled hard limits and the last applied local settings.
2. **Protective exits stay active** (stops, basket targets, account guard).
3. **New remote settings / pause / stop commands are not applied** until a fresh signed inbox arrives.
4. **Lease**: if the last lease `expiresAt` passes while offline, **new entries block** on both metals; open baskets still manage and exit.
5. **Events** keep appending to `events.jsonl` (cap + archive). MetalLink ships them in order when the link returns.
6. **Link status** in the chart dashboard: ONLINE (&lt;30s), STALE (&lt;5m), OFFLINE (≥5m).

Verified in unit tests: `backendDownPolicy(...).tradingUnchanged === true`.

This is not a 24-hour live demo soak; that remains a forward-test item once MetaEditor builds run on a VPS.
