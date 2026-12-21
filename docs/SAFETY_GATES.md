# Safety gates — reference price and news pause

`HOSTED_PLAN_ENABLED` stays false. These gates **block new entries**. They do not close a basket by themselves, do not prevent losses, and do not imply the account will grow. Open baskets still manage and exit under the existing target, stop, session and guard rules.

## 1. Reference-price pause

Compare the broker mid to an external reference quote (Oanda-style JSON).

| Input | Role |
| --- | --- |
| `UseReferencePriceGate` | Default true |
| `ReferenceFeedFile` | Common/Files path, default `MetalBasket\feeds\reference.json` |
| `ReferenceFeedUrl` | Optional URL; add it to the terminal WebRequest allow-list. No API token belongs in this repo |
| `GoldMaxDriftPrice` / `SilverMaxDriftPrice` | Max absolute mid drift in price units (starting values for demo, not tested live) |

Behaviour:

- Drift above the threshold → `REF_PRICE_DRIFT`, new entries blocked for that metal.
- **Live** account and feed missing or unreadable → `REF_PRICE_FEED` (fail closed).
- Demo without a feed does not fail closed, so a demo terminal can still run. Strategy Tester soft-fails the same way.
- Sample fixture: `mql5/fixtures/sample-reference-quotes.json` labelled **Sample · not a live reference feed**.

## 2. News pause

Keep the existing high-impact **USD** blackout (`UseNewsFilter`, default true).

Sources, merged (earliest active or next event wins):

1. Terminal Calendar API (`CalendarValueHistory`) — broker calendars commonly mirror Forex Factory-style prints.
2. Optional Forex Factory-style JSON via `NewsCalendarFile` or `NewsCalendarUrl`.

Windows stay `NewsBeforeMinutes` / `NewsAfterMinutes` (silver uses the wider 45/45 defaults). Around those events the EA sets `NEWS_BLACKOUT` and does not open a new basket. If the filter is on and **every** configured source errors, live/demo fail closed with `NEWS_FEED` (tester soft-fails).

Sample fixture: `mql5/fixtures/sample-forexfactory-calendar.json` labelled **Sample · not a live Forex Factory calendar**.

## Tests

```bash
pnpm --filter @metalbasket/mql5 test
```

MetaEditor compile and a live reference/calendar check remain open on this Linux host.
