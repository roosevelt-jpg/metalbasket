# Hosted credentials and orchestrator (Session 19)

`HOSTED_PLAN_ENABLED` stays **false**. This session scaffolds envelope encryption, the orchestrator agent API, and a fake host agent. No MT5 password UI, no live Windows hosts, no real broker login.

## Envelope encryption

- Package: `@metalbasket/shared` → `kms.ts` (also exported as `@metalbasket/shared/kms`).
- Each secret gets a random AES-256-GCM data key; that key is wrapped under `HOSTED_KMS_MASTER_KEY` / `APP_ENCRYPTION_KEY`.
- Prisma `HostedCredential` stores only `ciphertext`, `wrappedDataKey`, `kmsKeyId`.
- **Web** identity may encrypt. **Agent** identity alone may decrypt. Decrypt attempts by web throw.
- Local KMS audit entries record Encrypt/Decrypt with identity and key id — never plaintext.

## DB helpers (`packages/db/src/hosted.ts`)

| Helper | Role |
| --- | --- |
| `assertHostedConnectAllowed` | Throws while the flag is false (public connect must call this) |
| `storeHostedCredential` | Encrypts and upserts ciphertext columns |
| `destroyHostedCredential` | Crypto-shreds columns and sets `destroyedAt` |
| `loadHostedEnvelope` | Returns ciphertext columns or null if shredded |
| `ensureHostedInstance` / `scheduleOrchestratorJob` | Desired-state scaffolding |

## Orchestrator (`apps/orchestrator`)

Agent API (pull model):

- `POST /v1/agent/heartbeat`
- `GET /v1/agent/jobs` — returns job metadata + **ciphertext envelope only**
- `POST /v1/agent/jobs/:id/result`
- `POST /v1/agent/instances/:id/status`

Auth:

- Production path: mutual TLS peer CN via `x-client-cert-cn` (terminator-set).
- Local/scaffold: `ORCHESTRATOR_AGENT_TOKEN` + `x-agent-host` / `x-agent-token`.

Fake agent (`src/fake-agent.ts`) heartbeats, pulls a `PROVISION` job, unwraps with agent KMS identity, reports `SUCCEEDED` / instance `RUNNING`. Plaintext never returns to the orchestrator.

## Tests

- `packages/shared` — encrypt/decrypt permission + fingerprint
- `packages/db` — flag refusal, ciphertext store, shred, job create
- `apps/orchestrator` — health, 401, full fake-agent round-trip

## Explicitly out of scope here

- Flipping `HOSTED_PLAN_ENABLED`
- Hosted connect form / password field in the web app
- Real Windows host / Packer build (session 20 sim only — see `docs/HOST_AGENT.md`)
- Stripe hosting subscription (session 21+)
