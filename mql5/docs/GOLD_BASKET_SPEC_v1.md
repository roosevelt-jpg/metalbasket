# XAUUSD Basket Scalper EA v1.0 (committed baseline)

This file is the v1 gold-only baseline referenced by SPEC.md. MetalBasket v2 applies every rule here **per metal** unless the v2 section overrides it.

## Core rules (still in force)

- Demo-only by default; live requires explicit confirm inputs.
- Hedging accounts only.
- Broker-side stop on every position; never widen a stop; unverified protection closes and halts that metal.
- No martingale, averaging down, or unlimited grids. Adds only in profit with spacing.
- Volume rounds down; skip if min lot exceeds remaining risk.
- Signals on completed M5 bars only (v1). Fail closed on bad data.
- Never touch foreign magic/symbol positions.
- Pause never disables protective exits. Network input cannot open or modify trades.

## v1 cycle

IDLE → signal → ENTERING → MANAGING → EXITING → COOLDOWN → IDLE.

## Superseded by v2

Multi-symbol `MetalContext`, account guard, combined exposure cap, signal score, confidence sizing, remote lease/settings, and MetalLink telemetry. See root `SPEC.md` § EA specification v2.
