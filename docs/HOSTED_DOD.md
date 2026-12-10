# Hosted plan definition of done (Session 22)

`HOSTED_PLAN_ENABLED` stays **false** until every Open item below is closed with dated evidence.

## Hosted plan

| Item | Status | Evidence |
| --- | --- | --- |
| Provisioning submit → Connected under 3 minutes on demo | Open | Needs real Windows host (session 20 gap) |
| Load test sets per-host `capacity` at peak volatility | Partial (sim) | `apps/host-agent/src/load.test.ts` recommends capacity under 60% CPU / 75% RAM for 40 sim terminals |
| Watchdog restarts killed / frozen / disconnected; 3 failures → Degraded + alert | Partial (sim) | Watchdog tests + `alertInstanceDegraded` notifies user/admin; live host still open |
| Host-loss drill: re-provision on spare, stops intact, no duplicate baskets | Partial (sim) | `fleet-ops.test.ts` MOVE rehome; broker stops / basket dedupe need live demo |
| Credential tests: no plaintext in DB/logs/Sentry/backups/API; web cannot decrypt; disconnect shreds | Partial | KMS tests + `credential-leak.test.ts` + `scan-credential-leaks.sh`; live Sentry/backup sample still ops |
| Penetration test of fleet + credential flow | Open | Packet in `docs/HOSTED_HARDENING.md` |
| Written legal sign-off | Open | `docs/LEGAL_REVIEW.md` |

## Hosting billing

| Item | Status | Evidence |
| --- | --- | --- |
| Stripe test clock: renew / fail → grace / suspend / reactivate | Partial (sim) | `runHostingStripeClock` + `hosting-billing.test.ts`; live Stripe test clock still open |
| USDT monthly invoice cycle with fixtures | Partial (sim) | Underpayment rejected; full pay marks PAID — `confirmUsdtHostingInvoice` |
| Suspension never force-closes positions | Done (sim) | Safe-stop issues `PAUSE` only + wait-until-flat; never `STOP_BASKET` |
| Crypto-shred 30 days after lapse / on cancel | Done (job) | `shredLapsedHostedCredentials`; disconnect still shreds immediately |

## Enablement rule

Do not set `HOSTED_PLAN_ENABLED=true` until legal sign-off is recorded and the Open rows above are closed. Admin `saveAppSetting` still refuses enabling the flag in code.
