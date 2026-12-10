# Launch gate checklist (Session 18)

All items must be ticked before the first **live** user. Demo testing is allowed earlier. `HOSTED_PLAN_ENABLED` stays false until a separate hosted legal sign-off (`docs/LEGAL_REVIEW.md`).

| Gate | Status | Evidence / next action |
| --- | --- | --- |
| Written legal opinion on the model, licensing and broker referral | Open | Counsel packet in `docs/LEGAL_REVIEW.md` |
| Final terms, privacy, risk disclosure and refund policy published | Partial | Versioned drafts in `apps/web/content/legal/`; company placeholders remain; counsel must approve |
| Blocked-country list configured | Partial | `BLOCKED_COUNTRIES` AppSetting (seed default `[]`); ISO country list in `apps/web/src/data/countries.ts` for admin/onboarding |
| Signed IB agreement with PU Prime + rebate disclosure wording | Open | Outside this repo; record link here when signed |
| Demo forward-test evidence for both metals | Open / blocked on EA | Protocol + sample tables in `docs/FORWARD_TEST.md`; live rows wait for sessions 9–12 |
| Incident and kill-switch runbook tested | Partial | Runbook in `docs/OPERATIONS.md`; platform dry-run via `pnpm --filter @metalbasket/db test` kill-switch cases; EA acknowledgement waits for MetalLink |
| Legal sign-off on direct sales and crypto payments | Open | Listed for counsel in `docs/LEGAL_REVIEW.md` |
| Stripe account approved for this product | Open | Test-mode only today; live keys never in repo |
| Security checklist (session 17) | Done for platform | `docs/SECURITY_CHECKLIST.md` |
| Ingest load test p95 under 200 ms | Done (simulated) | `apps/ingest/src/load.test.ts` |
| Hosted plan | Explicitly off | `HOSTED_PLAN_ENABLED=false`; sessions 19–22 scaffolding complete; real Windows host, external pen test, and legal sign-off still open (`docs/HOSTED_DOD.md`) |

## Platform readiness snapshot

| Area | Status |
| --- | --- |
| Sessions 1–8, 13–17 | Done on `main` |
| Sessions 9–12 (EA) | Done (MQL5 + Node sim tests; MetaEditor compile still open) |
| Session 18 docs and system screens | Done |
| Session 19 (credentials + orchestrator) | Done scaffolding; flag still false |
| Session 20 (host agent + golden image) | Done sim scaffolding; real Windows Packer/host unverified |
| Session 21 (hosted UX + admin + billing) | Done scaffolding; password UI omitted while flag false |
| Session 22 (hosted hardening) | Done sim checks + packet; live fleet/pen test/legal open |
| Post-22 gap fixes (billing clock, shred, alerts, RISK/GAPS) | Done (sim); external blockers listed in `docs/GAPS.md` |

## Declaring launch

Do not mark this checklist complete until every Open row is closed with a dated artefact (PDF, signed email, demo journal, or CI log). Sample data in the product UI must keep its Sample / Hypothetical labels after launch.
