# Host agent and golden image (Session 20)

`HOSTED_PLAN_ENABLED` stays **false**. This session scaffolds the Windows host agent, ephemeral login ini, golden template copy, watchdog, host metrics, and a Packer image stub. There is **no real Windows host** in this Linux environment — lifecycle is proven in **sim mode** against the orchestrator (same pattern as EA sessions 9–12 without MetaEditor).

## Package: `apps/host-agent`

| Module | Role |
| --- | --- |
| `ini.ts` | Build / write / securely delete ephemeral `/portable` login ini (password TTL ≤ 120 s or until connected) |
| `template.ts` | Copy golden template into `instances/<id>/`; destroy on deprovision |
| `launcher.ts` | `SimLauncher` (CI) and `WindowsLauncher` stub (`terminal64.exe /portable /config:…`) |
| `watchdog.ts` | 10 s checks: process, MetalLink heartbeat, connected, algo trading, memory; backoff 10 s / 30 s / 2 min; degrade after 3 restarts/hour; never kill EXITING within 2 min grace |
| `metrics.ts` | CPU / RAM / disk for agent heartbeat |
| `jobs.ts` | `PROVISION` / `RESTART` / `DEPROVISION` (+ password update path) |
| `agent.ts` | Tick loop: heartbeat → pull jobs → sweep ini → watchdog |
| `main.ts` | Long-running entry (`HOST_AGENT_SIM=1` by default) |

Decrypt uses agent KMS identity only (`@metalbasket/shared/kms`). Plaintext never returns to the orchestrator.

## Golden image (Packer)

- `infra/packer/metalbasket-host.pkr.hcl` — placeholder builder (replace `null` with Windows Server 2022 cloud source).
- `infra/packer/scripts/setup-golden.ps1` — creates `D:\mb\golden`, `D:\mb\instances`, agent dir; writes `GOLDEN_TEMPLATE` marker.
- Real image steps (manual / future CI): install MT5 `/portable`, copy MetalBasket + MetalLink EX5 + presets, set max bars 5000, install host-agent as a service with outbound mTLS only.

## Tests

- `ini.test.ts` — password present then wiped from disk
- `watchdog.test.ts` — backoff, restart budget, EXITING grace
- `lifecycle.test.ts` — provision → restart → deprovision via orchestrator inject + sim launcher; `HOSTED_PLAN_ENABLED` remains false

## Known gaps

- No real Windows VM, Packer build, BitLocker, or broker login in this environment.
- Windows service installer / auto-logon terminal session not automated here.
- Acceptance “demo account on a real Windows host” remains open until a Windows builder is available.

## Out of scope

- Flipping `HOSTED_PLAN_ENABLED`
- Hosted connect UI / billing (session 21)
- Bastion, pen test, load test per host (session 22)
