# Hosted hardening (Session 22)

`HOSTED_PLAN_ENABLED` stays **false**. This session adds automated load/host-loss/credential-leak checks and the bastion / pen-test packet. Real Windows fleet, live pen test, and legal sign-off remain open.

## Automated evidence (this repo)

| Check | Evidence |
| --- | --- |
| Per-host load sim (40 terminals) + capacity recommendation | `apps/host-agent/src/load.test.ts` |
| Watchdog: killed / frozen / disconnected → Degraded after 3 restarts/hour | same file + `watchdog.test.ts` |
| Host-loss drill: rehome to spare, `MOVE` job, credentials untouched | `packages/db/src/fleet-ops.test.ts` |
| Credential leak scan (DB columns + repo + no password UI) | `scripts/scan-credential-leaks.sh`, `credential-leak.test.ts`, `password-scan.test.ts` |
| Break-glass audit never claims credential reveal / trading UI | `recordBreakGlass` |

```bash
pnpm --filter @metalbasket/db test -- fleet-ops.test.ts
pnpm --filter @metalbasket/host-agent test -- load.test.ts
./scripts/scan-credential-leaks.sh
```

## Bastion and RDP recording (runbook — not provisioned here)

1. Hosts accept **no inbound internet**. Agents dial out to the orchestrator over mTLS only.
2. Staff access only through a bastion with MFA + just-in-time approval.
3. RDP (or equivalent) sessions are recorded; recordings retained per compliance policy.
4. Nobody opens a hosted terminal’s trading UI. Any host touch is `HOST_BREAK_GLASS` with `credentialsRevealed=false`, `tradingUiOpened=false`.
5. Instance volumes use BitLocker (or cloud equivalent); folders ACL’d to the low-privilege terminal account.

## Penetration test packet

Before flipping `HOSTED_PLAN_ENABLED`, engage an external tester with this scope:

1. Hosted connect / credential envelope path (web encrypt, agent-only decrypt).
2. Orchestrator agent API auth (mTLS / token); job payloads must never include plaintext passwords.
3. Admin Servers / Host detail: no credential reveal, no trading UI.
4. Host agent filesystem: ephemeral ini TTL, golden template isolation, ACL assumptions.
5. Bastion / break-glass path and audit completeness.
6. Backup / log / Sentry redaction for hosted secrets.

Record the report path and date in `docs/HOSTED_DOD.md` and `docs/LEGAL_REVIEW.md` before enablement.

## Known gaps

- No live Windows host load at peak volatility — capacity numbers are sim-derived.
- No real bastion, RDP recorder, or BitLocker volume in this environment.
- External pen test not executed.
- Legal sign-off still open (`docs/LEGAL_REVIEW.md`).
