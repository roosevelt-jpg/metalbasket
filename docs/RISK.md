# Risk model and trade authority

`HOSTED_PLAN_ENABLED` stays false. This document states where trading authority lives and what the platform must never do.

## Who can open or modify a trade

Only the **MetalBasket Expert Advisor**, running inside an MT5 terminal, can call broker trading functions (`OrderSend` / position modify / close) subject to its hard limits and signed settings.

| Source | Can open / modify trades? |
| --- | --- |
| MetalBasket EA on the terminal | Yes, within hard limits and local guards |
| MetalLink / ingest / web / orchestrator / host-agent | **No** |
| Admin kill switch / pause / resume commands | Pause/resume **entries** only; never widen stops or open trades |
| User STOP (opt-in, step-up) | May request basket close; still executed only by the EA after signature checks |
| Hosted terminal restart / deprovision | Operational process control only; never a trading API |

Network inputs (settings envelopes, control commands, agent jobs) are reviewed so that **no code path opens or modifies a trade from the network**. Hosted safe-stop uses `PAUSE` + wait-until-flat deprovision — it does not issue force-close.

## Sample / hypothetical data

Seeded telemetry and charts are labelled Sample / Hypothetical. They are not live performance claims.

## Hosted credentials

Envelope ciphertext only in `HostedCredential`. Web may encrypt; only host-agent KMS identity may decrypt. Disconnect crypto-shreds. See `docs/HOSTED_HARDENING.md`.
