# Known gaps (post sessions 1–22)

Engineering scaffolding for SPEC sessions **1–22** is on `main`. Items below are **not** claimed done. `HOSTED_PLAN_ENABLED` stays **false**.

## Blocked outside this Linux environment

| Gap | Why blocked | Doc |
| --- | --- | --- |
| MetaEditor compile of MetalBasket / MetalLink | Needs Windows + MetaTrader 5 | `docs/METALLINK_EVIDENCE.md` |
| Live PU Prime demo forward-test journal | Needs compiled EA + demo terminals | `docs/FORWARD_TEST.md` |
| Real Windows host Packer image / broker login | Needs Windows builder | `docs/HOST_AGENT.md` |
| Provisioning &lt; 3 min measured on demo | Needs live host | `docs/HOSTED_DOD.md` |
| External penetration test | Needs engaged tester | `docs/HOSTED_HARDENING.md` |
| Written legal / IB / Stripe live approval | Counsel + vendor | `docs/LEGAL_REVIEW.md`, `docs/LAUNCH_GATE.md` |

## Closed or advanced in-repo (sim / fixtures)

| Item | Status |
| --- | --- |
| Stripe hosting clock (renew / fail / reminders 0·3·6 / suspend / reactivate) | Done (sim) — `hosting-billing.test.ts` |
| USDT hosting invoice underpayment rejection | Done (fixture) |
| Safe-stop never force-closes (`PAUSE` + wait-until-flat) | Done (sim) |
| Credential shred after retention days | Done (job helper + test) |
| Instance degraded alerts (user + admin) | Done |
| Credential leak scan script | Done — `./scripts/scan-credential-leaks.sh` |
| Host-loss MOVE drill / load capacity sim | Done (sim) |
| Network cannot open trades (policy statement) | Documented — `docs/RISK.md` |

## Still partial on platform

| Item | Notes |
| --- | --- |
| Accessibility axe on every key page | Not fully automated |
| Setup guide 19 illustration assets | Many placeholders |
| Live Sentry/backup redaction sample against production sinks | Ops |
| EA acknowledgement of kill switch on a real terminal | Needs MetaLink + MetaEditor |

## Next useful moves

1. Windows box: MetaEditor compile + checksum evidence.
2. Demo forward-test fill-in for `docs/FORWARD_TEST.md`.
3. Counsel sign-off; only then consider hosted enablement checklist in `docs/HOSTED_DOD.md`.
