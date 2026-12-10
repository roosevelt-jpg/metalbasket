# Legal review inputs (Session 18)

Counsel must answer these before live users. This file is an engineering brief, not legal advice. Placeholders such as `[COMPANY NAME]` stay until counsel supplies final entities.

`HOSTED_PLAN_ENABLED` remains **false**. Do not describe the product as “managed accounts” or “we trade for you” without written approval.

## Entity and licensing

1. Where is the operating company incorporated, and which regulator (if any) applies (for example SCA, DFSA, FSRA for UAE-facing activity)?
2. Is selling a self-install Expert Advisor that runs on the customer’s own MT5 account a regulated activity in each launch country?
3. What consumer / marketing rules apply to performance-like charts that show sample or hypothetical results?

## Broker referral and rebate

1. Does the PU Prime IB agreement allow this product’s referral flow and rebate disclosure text?
2. Approve the on-site rebate disclosure wording next to the referral link.
3. Confirm blocked-country obligations from the IB agreement and local law.

## Direct sales and crypto

1. Approve the one-time access fee path (card via Stripe and USDT), refund policy, and receipt content.
2. Confirm any VASP / money-transmission issues for receiving USDT.
3. Confirm Stripe product category and prohibited-business review for this EA.

## Risk disclosure and contracts

1. Approve final Terms, Privacy, Risk disclosure, and Refund policy (drafts under `apps/web/content/legal/`).
2. Approve consent capture (versions recorded at sign-up) and change-notification rules.
3. Approve the standard risk paragraph currently used as a placeholder in the SPEC.

## Hosted plan (do not enable yet)

1. Holding MT5 master passwords and running terminals for customers: licensing as discretionary / portfolio management or similar?
2. Do broker client terms forbid sharing login credentials with a third party?
3. Approve a separate, versioned hosted authorisation consent and disconnect / crypto-shred rules.
4. Record written sign-off here before flipping `HOSTED_PLAN_ENABLED`.
5. Close Open rows in `docs/HOSTED_DOD.md` (pen test + live fleet evidence) before enablement.

## Sign-off log

| Date (Asia/Dubai) | Reviewer | Scope | Outcome | Artefact |
| --- | --- | --- | --- | --- |
| — | — | — | Pending | — |
