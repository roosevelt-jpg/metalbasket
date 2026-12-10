# Cursor build spec: gold and silver EA with subscriber platform

Dec 10, 2026

## How to use this spec in Cursor

This is the single source of truth for building two things: a MetaTrader 5 Expert Advisor (EA) that trades gold (XAUUSD) and silver (XAGUSD) on each user's own PU Prime account, and a free, referral-gated web platform that onboards, verifies, monitors and supports those users. Paste it into the repository as `SPEC.md` and point Cursor at it every session.

**Working rules for Cursor (paste these into `.cursor/rules/project.mdc`):**

1. Read `SPEC.md` and the session's section before writing code. Build only that session's scope (see Build order).
2. Produce working code, not mockups or pseudocode. No placeholder buttons, fake data in production paths, or fabricated integrations.
3. Never claim compilation, test passes, profitability or deployment without evidence. Paste the command and its output.
4. Never commit secrets. Use `.env.local` and `.env.example` with dummy values only.
5. Never add a feature that lets the web platform open, modify or close trades on a subscriber terminal. The only remote control allowed is the bounded, EA-validated config and pause channel defined in this spec.
6. Never add martingale, loss-recovery sizing, averaging down or unlimited grids, even if a later prompt asks.
7. Do not place live trades or connect a real-money account during development. Demo accounts only.
8. Finish each session with: files changed, commands run with output, tests and results, known gaps.

**Product in one paragraph.** The product is called MetalBasket. There are two ways in. Free path, gated by referral: a user creates an account on the platform, opens a PU Prime account through the referral link the admin has set, submits their MT5 account number, and waits while an admin confirms that the account sits under the IB (for example by matching it against PU Prime's IB client list). Only then can they download the EA and pair their terminal. Paid path: a user who keeps their own broker pays an access fee (default $50 one-time, set by the admin) by Stripe or USDT, and the download unlocks once the payment is confirmed. Users then choose a plan: self-install (they run MT5 on their own PC or VPS) or hosted (we run a dedicated MT5 terminal for them on our Windows servers, for a monthly hosting fee (default $50 a month, set by the admin, on top of the access path)). The EA runs in the user's own MT5 terminal (their PC or their own VPS), demo first, and scalps gold and silver around the clock: it opens a basket on a signal, closes it at the basket profit target (or stop, age limit or guard), waits out the cooldown, and re-enters only on a fresh signal. It stands aside during high-impact news and when the market is closed. It sends a heartbeat with account and basket telemetry to our API every few seconds. The user sees positions, P&L, basket history and risk settings in a web dashboard and can pause or stop the bot. The admin sees every user, referral verification status, every account's health and an audit log, and can trigger a fleet-wide pause. On the self-install plan the platform never holds MT5 passwords; on the hosted plan it holds them only encrypted, readable by the host machines alone. In both plans it never sends trade orders.

**Tech stack (recommended defaults, change only with a reason):**

| Layer | Choice | Why |
| --- | --- | --- |
| Monorepo | pnpm workspaces + Turborepo | One repo for web, ingest service, shared types and MQL5 |
| Web app | Next.js (App Router) + TypeScript, strict mode | Landing page, dashboards and admin in one app; server components keep secrets server-side |
| UI | Tailwind CSS + shadcn/ui (Radix) + lucide icons + Recharts | Accessible primitives, fast to build, easy to theme |
| Database | PostgreSQL (Neon or Supabase) + Prisma ORM | Relational data, migrations, row-level ownership checks in code |
| Time-series | Same Postgres, partitioned `telemetry_snapshot` table by day, 30-day retention | Avoids a second database at launch |
| Cache and presence | Redis (Upstash) | Rate limits, last-seen per account, kill-switch flag, live fan-out |
| Ingest API | Separate Fastify service (`apps/ingest`) in TypeScript | Isolates high-frequency EA traffic from the web app; scales on its own |
| Live updates to browser | Server-Sent Events from the web app, fed by Redis pub/sub | Simpler than WebSockets, works through proxies |
| Auth | Auth.js (NextAuth) with email magic link + Google, TOTP 2FA required for admins | No password storage for most users |
| Billing | Stripe Checkout (one-time payment) + webhooks for the own-broker path; USDT payments verified on-chain or by an admin | Access unlocks on a verified IB referral or a confirmed payment |
| Email | Resend + React Email templates | Transactional email |
| Jobs | Inngest or a cron worker in `apps/ingest` | Daily rollups, stale-terminal detection, IB list re-checks |
| Hosting | Vercel (web), Fly.io or Railway (ingest), Neon (DB) | Managed, low ops for a small team |
| Observability | Sentry + structured JSON logs + uptime monitor on `/healthz` | Know when the backend is down before subscribers do |
| EA | Native MQL5, no DLLs | Same rule as the original EA spec |

**Repository layout:**

```text
apps/
  web/            Next.js: marketing, auth, subscriber app, admin
  ingest/         Fastify: /v1/ea/* endpoints, jobs
packages/
  db/             Prisma schema, migrations, seed
  shared/         zod schemas for telemetry, config, API types; risk-bound constants
  ui/             shared components and design tokens
  emails/         React Email templates
mql5/
  MQL5/Experts/MetalBasket/MetalBasket.mq5
  MQL5/Include/MetalBasket/*.mqh
  MQL5/Scripts/MetalBasket/RunUnitTests.mq5
  presets/  tests/  scripts/  docs/
SPEC.md
.cursor/rules/project.mdc
.env.example
```

## Compliance and risk disclosure

No user may be onboarded to a live account until a qualified lawyer has reviewed the business model and signed off in writing. This section is a product checklist, not legal advice, and the regulators named here are examples to raise with counsel, not a complete or confirmed list.

**Why this matters.** Giving away the EA does not take the business outside regulation. IB referral rebates from PU Prime are compensation for bringing clients to a broker, so the bot is paid for indirectly, by the trading volume it generates. Distributing an automated trading tool, operating it for others, publishing performance figures, and steering users to one broker in return for rebates can each count as a regulated activity, such as investment advice, portfolio management, arranging deals or promoting financial products. In the UAE, questions to put to counsel include whether the Securities and Commodities Authority (SCA) onshore, the DFSA in DIFC, or the FSRA in ADGM would regard any of these as regulated, and whether a licence, exemption or partner structure is needed. Subscribers in other countries bring their own rules, such as the FCA in the UK, ESMA and national regulators in the EU, and the CFTC and NFA in the US, where retail spot metals on leverage are heavily restricted.

**Questions for the legal review (record answers in `docs/LEGAL_REVIEW.md`):**

1. Is providing this EA free, with default presets, in exchange for opening an account under our IB code a regulated activity where the company is based and where subscribers live?
2. Does a hosted dashboard with risk settings, pause controls and admin kill switch amount to managing accounts?
3. Is the IB arrangement with PU Prime allowed for users in each target country, does it need a licence or a regulated partner, and how must the rebates be disclosed? Does a bot that scalps around the clock create a conflict of interest, because more trades mean more rebates?
4. Which countries must be blocked at signup, and is a country self-declaration enough?
5. What may marketing say about performance, backtests and demo results?
6. Which data protection law applies (for example the UAE Personal Data Protection Law, and GDPR for EU residents), and what does that require for telemetry retention and consent?
7. What terms of service, risk disclosure, refund policy and complaints process are required?

**Product requirements that ship regardless of the legal outcome:**

- **Risk disclosure** shown on the landing page footer, the pricing page, at signup (unticked checkbox, required), in onboarding before download, and again before a subscriber marks an account as live. Store the version and timestamp of each acceptance in `consent_record`.
- **Live-trading gate.** A subscriber can only mark an MT5 account as live after: at least 14 days of demo telemetry from that account (admin-configurable), re-accepting the live-risk disclosure, and typing a confirmation phrase. The EA still requires `AllowLiveTrading=true` and the account-number confirmation input locally.
- **No performance promises.** Marketing copy, emails and the dashboard never state expected returns, win rates or "passive income". Any backtest or demo figure shown publicly is labelled "Hypothetical. Past or simulated results do not guarantee future results" and links to the methodology. The signal score and confidence sizing are never described as a chance of profit or a "high-probability" guarantee.
- **No custody, no credentials.** The platform never takes deposits for trading, never holds MT5 passwords, and never places trades.
- **Referral disclosure.** The referral link is the access gate, so it is disclosed plainly next to the link: "We receive a rebate from PU Prime based on your trading volume." The EA's trading logic must never take rebates into account: no input, preset or default may raise trade frequency to raise volume, and presets are chosen on risk alone. A feature flag `REFERRAL_GATE_ENABLED` keeps the gate switchable so the model can change if counsel requires it.
- **Country controls.** `BLOCKED_COUNTRIES` config list enforced at signup (self-declared country plus IP check) and shown in admin.
- **Records.** Keep audit log, consent records, referral verification history and support tickets for the retention period counsel specifies (default 7 years for billing, 12 months for telemetry snapshots after rollup).

**Direct sales and crypto payments.** The paid path means the company is selling a trading tool directly, not just earning rebates, so the legal review must cover it too. Questions to add for counsel:

1. Does selling an automated trading EA for a fee, to users in each target country, need a licence or a specific structure, and which disclaimers must the checkout show?
2. Does accepting USDT as payment for software need anything under UAE rules (for example from VARA in Dubai or the Central Bank's payment token rules), and what anti-money-laundering checks apply to crypto receipts?
3. What VAT applies to the sale of digital services, and must invoices be issued?
4. What refund policy is required, and how are refunds handled for USDT payments?
5. Will Stripe accept this business? Stripe restricts some trading-related products, so confirm in writing before relying on it.

**Hosted plan: the biggest regulatory question.** Holding a user's MT5 master password and running the terminal that trades their account is much closer to managing client accounts than selling software is. In many countries that needs a licence (for example portfolio or discretionary account management), and in the UAE it should be raised specifically with counsel for SCA, DFSA or FSRA, depending on where the company is set up. Also check whether PU Prime's and other brokers' client terms allow customers to share login credentials with a third party, because breaching them could get user accounts closed. Product rules: the hosted plan ships behind `HOSTED_PLAN_ENABLED=false` and is only switched on after written legal sign-off; the hosted authorisation consent is separate, versioned and re-accepted on every change; the user can disconnect at any time; and marketing never calls the hosted plan "managed accounts" or "we trade for you" unless counsel approves that wording. Add to the launch gate: "Legal sign-off on the hosted plan and broker terms".

Recurring hosting billing also needs counsel to approve the subscription terms: auto-renewal disclosure at checkout, how to cancel, what happens to open positions when hosting stops for non-payment, refund rules for part-months, and VAT on a monthly digital service.

Product requirements: the checkout shows the price, that it is a one-time fee for one MT5 account, what is and is not included, the refund policy and the risk disclosure (required checkbox); every confirmed payment gets a receipt; USDT payments keep the full on-chain record. Add to the launch gate: "Legal sign-off on direct sales and crypto payments" and "Stripe account approved for this product".

**Standard risk disclosure text (placeholder, counsel must approve the final wording):**

> Trading leveraged products such as gold and silver CFDs carries a high level of risk and may not be suitable for everyone. You can lose more than you expect, including all of your deposited funds. This software is a tool that runs on your own trading account under your control. It does not provide investment advice, and no result is guaranteed. Simulated and past results do not predict future results. Gaps, slippage, broker outages and software or connectivity failures can cause losses beyond configured limits. Only trade with money you can afford to lose, test on a demo account first, and seek independent advice if you are unsure.

**Launch gate checklist (all must be ticked before the first user goes live):**

- [ ] Written legal opinion on the model, licensing and broker referral
- [ ] Final terms of service, privacy policy, risk disclosure and refund policy published
- [ ] Blocked-country list configured
- [ ] Signed IB agreement with PU Prime that allows this use, with rebate disclosure wording approved
- [ ] Demo forward-test evidence documented for both metals
- [ ] Incident and kill-switch runbook tested

## Architecture: terminal to backend

MetalBasket offers two plans, and both run the same EA with the same safety rules. **Self-install** (option A below): the EA runs in the user's own MT5 terminal on their PC or VPS, and our servers host the website, dashboards, license and settings; we never hold MT5 passwords. **Hosted** (option B below): the user gives us their MT5 login, server and master password, and we run a dedicated MT5 terminal for them on our Windows server fleet, close to the broker's trade servers, 24/7. Both plans still need the free referral or the paid access fee; the hosted plan adds a monthly hosting fee (default $50 a month, set by the admin, separate from the $50 one-time access fee). The hosted plan stays behind the `HOSTED_PLAN_ENABLED` flag until the legal review approves it, because holding trading credentials and running terminals for users is the riskiest part of the business, legally and technically.

```mermaid
flowchart LR
  Broker[MT5 broker server]
  subgraph Terminal[MT5 terminal: user's PC/VPS, or our host on the hosted plan]
    MB[MetalBasket EA<br/>trades gold and silver<br/>broker stops, local risk guards]
    Files[(state.json / events.jsonl / inbox.json)]
    ML[MetalLink EA<br/>HTTPS every 10 s, 3 s timeout]
  end
  Ingest[Ingest API - Fastify<br/>verify HMAC, validate, store]
  Data[(Postgres + Redis)]
  Web[Web app - Next.js<br/>dashboards, admin, SSE]
  Browser[Browser: users and admins]
  MB -- orders with stop loss --> Broker
  MB <--> Files
  Files <--> ML
  ML <-- HTTPS --> Ingest
  Ingest -- writes --> Data
  Data <--> Web
  Web <--> Browser
```

MetalBasket talks only to the broker. MetalLink carries telemetry up and signed settings, pause and the license lease down, so if the backend fails the terminal keeps trading on its own limits.

**Options compared:**

|  | A. Subscriber terminal + HTTPS telemetry (recommended) | B. Hosted MT5 fleet on our Windows VPSs | C. Third-party cloud MT5 API |
| --- | --- | --- | --- |
| Who holds the MT5 password | Only the subscriber | We do (needed to log terminals in) | The third party |
| Regulatory exposure | Lowest: subscriber runs software on their own account | Highest: we operate trading on client accounts | High, plus vendor risk |
| Our infra cost per subscriber | Near zero | A Windows VPS slot per account, plus ops | Per-account API fee |
| Uptime of the bot | Depends on subscriber's PC or VPS | We control it | Vendor controls it |
| Onboarding effort | Install MT5, copy files, allowlist URL, paste token | Enter credentials in our app | Enter credentials in our app |
| Data freshness | 5 to 10 seconds | Real time | Near real time |
| Blast radius of a backend bug | Telemetry and settings only; trading logic is local | All accounts at once | All accounts at once |

**How option A works:**

1. **MetalBasket (trading EA)** runs on one chart and trades both XAUUSD and XAGUSD. It never makes network calls except optional Telegram. Every second it writes an atomic state snapshot (`MetalBasket/<login>/<magic>/state.json`) to the terminal's common files folder.
2. **MetalLink (companion EA)** runs on a second chart in the same terminal. MT5 runs each chart's EA in its own thread, so a slow or failing `WebRequest` in MetalLink can never delay a stop, exit or risk check in MetalBasket. Every 10 seconds MetalLink reads the snapshot, posts it to `POST /v1/ea/heartbeat` with a 3-second timeout, and writes the response to `inbox.json`.
3. **The heartbeat response** carries the subscriber's signed settings document, the license lease, and the desired run state (run or paused). MetalBasket reads `inbox.json` on its timer, verifies the HMAC signature and version number, clamps every value to its own compiled-in hard bounds, and only then applies it.
4. **Trade events** (basket opened, position filled, basket closed, guard tripped) are appended to `events.jsonl` by MetalBasket and shipped in order by MetalLink to `POST /v1/ea/events` with idempotency keys, so nothing is lost while offline.
5. **Ingest service** validates with zod, writes to Postgres, updates Redis presence, and publishes to a per-account channel that the web app streams to the browser over SSE.

**What the backend can and cannot make the EA do:**

| Action | Allowed | Safeguards |
| --- | --- | --- |
| Pause new entries (subscriber, admin per-account, admin fleet kill switch) | Yes | Pause only ever makes the bot safer; exits and stops keep working |
| Resume | Subscriber only | Ignored if the EA is locally HALTED, DAILY\_LOCK or RECOVERY |
| Change risk settings | Subscriber, within admin bounds | Signed, versioned, clamped again to EA hard limits; applied only when the basket for that metal is flat |
| Close the bot's basket ("Stop") | Only if the subscriber set `AllowRemoteStop=true` in EA inputs | Subscriber 2FA re-auth, single-use nonce, 60-second expiry, signed; EA closes only its own magic-number positions through its normal close path, then halts |
| Open, modify or reverse trades | Never | Not in the protocol; the EA has no code path for it |
| Admin closes a subscriber's positions | Never | Admin kill switch is pause-only |

**Backend outage behaviour (must be tested):**

- MetalBasket keeps trading with its last valid settings, broker-side stops, daily limits and drawdown guards. Nothing about safety depends on the network.
- License lease: each heartbeat returns a lease valid for 72 hours. If the lease expires (referral verification revoked, account disabled, or backend unreachable for 72 hours), MetalBasket blocks new entries but keeps managing and exiting open baskets. The dashboard on the terminal says why.
- MetalLink backs off exponentially (10 s, 20 s, 40 s, up to 5 minutes) and keeps queuing events locally (cap 10,000 lines, oldest rolled to an archive file).
- The web app shows "Last seen 7 min ago" and greys out live numbers instead of showing stale values as current.

**MT5 setup the subscriber must do once:** allow `WebRequest` for `https://api.<yourdomain>` in Tools > Options > Expert Advisors, enable Algo Trading, attach MetalBasket to an XAUUSD chart and MetalLink to any other chart, and paste the device token into MetalLink's input. Onboarding walks them through each step with screenshots.

### Hosted plan (option B)

Each hosted user gets one dedicated, isolated MT5 terminal instance on our Windows server fleet, running MetalBasket and MetalLink exactly as a self-install user would. The only differences are who runs the computer and that we hold an encrypted copy of the MT5 master password so the terminal can log in.

**Fleet layout**

- **Hosts:** Windows Server 2022 VMs, sized to start at 8 vCPU / 32 GB RAM / 256 GB SSD, in the cloud region or data centre with the lowest measured ping to the broker's trade server (measure from 3 candidate regions with MT5's own `TERMINAL_PING_LAST` before choosing; do not assume). Target capacity 20 to 40 terminals per host; confirm the real number with a load test (CPU under 60% and RAM under 75% at peak news volatility) and store it per host as `capacity`.
- **Terminal instances:** each in its own folder `D:/mb/instances/<instanceId>/` created from a golden template (MT5 installed with `/portable`, MetalBasket and MetalLink EX5 files, presets, "Max bars in chart" set to 5000 to save memory, news and auto-update settings fixed). Started with `terminal64.exe /portable /config:<ephemeral ini>`, where the ini's `[Common]` section holds login, password and server, and `[StartUp]` attaches MetalBasket to XAUUSD M5 with the user's preset. MetalLink is attached by the same startup profile and paired automatically with an internal device token.
- **Host agent:** a Windows service on every host (`apps/host-agent`, Node or .NET). It connects out to the orchestrator over mutual TLS; hosts accept no inbound connections from the internet. Because MT5 needs a desktop session, terminals run inside a dedicated low-privilege Windows account that is auto-logged-on into a locked session at boot; the agent launches terminals into that session.
- **Orchestrator:** a service in `apps/orchestrator` that owns the desired state: which instance runs on which host, with which settings. It schedules jobs, which agents pull.

**Provisioning flow**

1. The user submits login, server and master password with explicit consent. The web app encrypts the password immediately (below) and never stores or logs the plain text.
2. The orchestrator picks a host with free capacity (lowest load, never above 85% of `capacity`) and creates a `PROVISION` job.
3. The host agent pulls the job, asks the KMS to decrypt the credential (only the host agents' identity has decrypt permission), copies the golden template into a new instance folder, writes the ini to a per-instance folder readable only by the terminal account, starts the terminal, and deletes the ini as soon as the first heartbeat shows the account connected (or after 120 s, whichever is first). The plain password exists only in agent memory and that short-lived file.
4. Status shown to the user moves through Queued, Starting terminal, Logging in, EA running, Connected. Login failure sets `CREDENTIALS_INVALID` and asks the user to re-enter.
5. MT5 keeps the account in its own encrypted account store inside the instance folder, so restarts do not need the password again; the instance folder lives on a BitLocker-encrypted volume.

**Watchdog and auto-restart** (host agent, every 10 s per instance):

- Checks: process alive; MetalLink heartbeat under 30 s old; `TERMINAL_CONNECTED` true; Algo Trading allowed; memory under its limit (default 1.5 GB); terminal not frozen (heartbeat sequence advancing).
- Action: restart the terminal with exponential backoff (10 s, 30 s, 2 min). After 3 restarts in an hour, stop retrying, mark the instance `DEGRADED`, alert admins and the user. Never kill a terminal whose EA is in EXITING unless it has been frozen for more than 2 minutes; broker-side stops protect positions throughout.
- Host checks: CPU, RAM, disk, clock sync (NTP drift under 500 ms), network ping to broker. A host failing checks is marked `UNHEALTHY` and gets no new instances.

**Maintenance and scaling**

- Keep at least one spare host (N+1). When fleet usage passes 75% of total capacity, alert admins to add a host; host creation is scripted (Packer image + Terraform or the provider's CLI).
- Moving an instance (drain, rebalance or host failure): pause entries, wait until both baskets are flat (or a 30-minute limit, then alert), stop, copy the instance folder or re-provision from the credential, start on the new host, confirm Connected. On sudden host loss, re-provision on another host immediately; open positions keep their broker stops while it happens.
- Windows patches and MT5 build updates are applied on a canary host first, then fleet-wide only during the weekend market close.

**Credential handling**

- **Envelope encryption:** each credential is encrypted with its own data key (AES-256-GCM); the data key is encrypted by a KMS master key (AWS KMS, Google Cloud KMS or Azure Key Vault). Only ciphertext and the wrapped key are stored in `HostedCredential`.
- **Who can decrypt:** only host agents, by their machine identity, logged by the KMS. The web app can encrypt but not decrypt. No admin screen, API, export, log or support tool can show a password; admins see only "Stored, last used at".
- **Rotation:** the user can replace the password any time ("I changed my MT5 password"); the instance re-logs in with the new one and the old ciphertext is destroyed. The KMS master key rotates yearly.
- **Revocation ("Disconnect and delete my credentials"):** pause entries; if baskets are open, the user chooses "Wait until flat" or "Close bot positions now" (step-up); then the terminal stops, the instance folder is securely deleted, and the data key is destroyed in the KMS (crypto-shredding). The user gets a confirmation and is advised to change their MT5 master password at the broker. Every step is audited.
- **Suspension:** account suspension, license revocation or a chargeback pauses entries immediately and stops the instance once flat.
- **Staff access:** hosts reachable only through a bastion with MFA and just-in-time approval; RDP sessions are recorded; nobody uses a hosted terminal's trading UI. Any manual action on an instance is an audited break-glass event.

**What does not change:** the EA's safety rules, hard limits, signed settings, admin pause-only kill switch, and the rule that no network input can open or modify a trade. On the hosted plan the admin can stop or restart a terminal process for operational reasons, but that is never a way to place, close or alter trades.

## EA specification v2: gold and silver

One MetalBasket instance trades XAUUSD and XAGUSD, each with its own preset, signal, basket and state machine, under one account-wide risk guard and one combined exposure cap. Commit the original "XAUUSD Basket Scalper EA v1.0" spec as `mql5/docs/GOLD_BASKET_SPEC_v1.md`. Every rule in it still applies per metal unless this section changes it; where they conflict, this section wins.

**Non-negotiable safety rules (carried over, apply to both metals):**

- Demo-only by default. Live needs `AllowLiveTrading=true` plus `ConfirmLiveAccount=<account login>` matching the connected account; otherwise fail closed.
- Hedging accounts only (`ACCOUNT_MARGIN_MODE_RETAIL_HEDGING`). Reject netting with a clear message.
- Every position has a broker-side stop loss placed with the order. If protection cannot be verified after fill, close that position immediately and halt entries for that metal. Never widen a stop.
- No martingale, loss-recovery multipliers, averaging down, or unlimited grids. Adds only in profit, by `MinEntrySpacingATR`, while trend is valid, up to `MaxPositions`.
- Volume always rounds down; skip the entry if minimum lot exceeds remaining risk.
- Completed candles only, signals once per closed M5 bar per metal.
- Fail closed on invalid config, stale quotes, missing indicator data, missing calendar (when filter on) or unknown exposure.
- Never touch manual trades or other EAs' positions. Ownership = magic number + symbol + persisted position identifiers.
- Pause never disables protective exits. Nothing from the network can open or modify a trade.

**What changes in v2:**

1. **Multi-symbol engine.** Attach to any chart; the EA trades the symbols in `GoldSymbol` (default `XAUUSD`) and `SilverSymbol` (default `XAGUSD`), with automatic broker suffix detection (for example `XAUUSD.s`, `XAGUSD-ECN`) and explicit override. Each enabled metal gets a `MetalContext` struct: symbol specs, indicator handles, signal state, basket, state machine, persistence file. Drive per-metal new-bar detection from `OnTimer` (1 s) plus `OnTick`, because `OnTick` only fires for the chart symbol.
2. **Separate magic numbers.** `MagicBase` input; gold uses `MagicBase`, silver uses `MagicBase+1`. Namespace = account + server + symbol + magic. One terminal-global lock on account + `MagicBase`.
3. **Separate baskets and state machines.** Each metal runs its own INIT, IDLE, ENTERING, MANAGING, EXITING, COOLDOWN, DAILY\_LOCK, RECOVERY, HALTED states with its own cycle IDs (`XAU-20261210-0007`). A RECOVERY or HALTED state on one metal does not stop the other metal from managing exits, but it does block new entries on both until reconciled (unknown exposure anywhere is account-level risk).
4. **Account-wide risk guard** (new `AccountGuard.mqh`, its own states: OK, ENTRY\_LOCK, CLOSE\_ALL\_LOCK, HALTED):
   - `AccountDailyLossLimitPct`: combined bot realized + open P&L since broker-day start. Breach closes both baskets and locks entries until the next broker day.
   - `AccountDailyProfitTargetPct`: locks new entries on both metals; open baskets close by their own rules.
   - `AccountMaxPeakDrawdownPct`: from persisted equity high-water mark. Breach closes both baskets and HALTS until an explicit operator reset on the chart.
   - `MinMarginLevelPct` and `MaxMarginUsagePct` checked against the whole account (including non-bot positions) before every entry, using `OrderCalcMargin` for the projected order.
   - Per-metal daily limits stay and must be less than or equal to the account limits (validated at init).
5. **Combined gold and silver exposure cap** (`ExposureCap.mqh`), checked before every entry on either metal, after rounding volume down:
   - `MaxCombinedOpenRiskPct`: sum of loss-to-stop of all open bot positions on both metals plus the proposed order, from `OrderCalcProfit`, as % of equity.
   - `MaxCombinedNotionalPct`: sum of notional (volume x contract size x price, converted to account currency) as % of equity. Read contract size from `SYMBOL_TRADE_CONTRACT_SIZE`; never assume 100 oz gold or 5,000 oz silver.
   - `MaxConcurrentBaskets`: 1 or 2. With 1, a metal can only start a basket when the other is flat.
   - `CorrelationMode`: `SAME_DIRECTION_FULL` (default; gold and silver are treated as fully correlated, no diversification credit) or `BLOCK_OPPOSITE` (refuse a basket opposite to the other metal's open basket).
   - If both metals signal on the same bar, `PriorityMetal` (default gold) goes first, then caps are recomputed for the second.
   - If the cap would be exceeded, reduce volume (rounded down) to fit; if below minimum lot, skip and log `CAP_SKIP`.
6. **News filter** applies high-impact USD events to both metals (same blackout windows per metal input).
7. **Remote settings and pause** (`RemoteConfig.mqh`). Reads `inbox.json` written by MetalLink. Verifies `HMAC-SHA256(device_secret, payload)` with MQL5 `CryptEncode`, rejects version numbers not greater than the last applied, clamps every value to compiled-in `HARD_MAX_*` constants, and applies risk changes only when that metal's basket is flat. Pause applies immediately. Remote stop is honoured only if the local input `AllowRemoteStop=true` and the command nonce is unused and under 60 s old.
8. **License lease.** `inbox.json` includes a signed `lease_expires_at`. After expiry, block new entries on both metals, keep exits and stops, show `LICENSE EXPIRED` on the chart dashboard. Strategy Tester ignores the lease.
9. **Telemetry files** (`Telemetry.mqh`): every 1 s write `state.json` (temp file then rename) and append trade events to `events.jsonl` in the common files folder. Schema is defined in the API section and mirrored in `packages/shared`.
10. **Chart dashboard:** two columns (Gold, Silver) with state, spread, signal, positions, lots, basket P&L, target and stop; a top row for the account guard (daily P&L vs limit, drawdown vs limit, margin level, combined risk vs cap, link status, license). Buttons: Pause/Resume per metal and all, Close Gold Basket, Close Silver Basket, Emergency Halt All, Reset Halt (flat and confirmed only).

**Around-the-clock scalping cycle.** Each metal runs continuously whenever its market is open: IDLE, signal, ENTERING, MANAGING (adds only in profit), EXITING at the basket profit target, stop, age limit or guard, confirmed flat, COOLDOWN, then IDLE again, where it waits for a fresh signal on a later closed bar. It never re-enters just because a basket closed in profit. It stands aside, without closing open baskets unless a guard requires it, during:

- the high-impact USD news blackout (`NewsBeforeMinutes` / `NewsAfterMinutes`, default 30 each);
- symbol session closed (weekend, daily maintenance break) and `RolloverExcludeMinutes` around the broker's daily rollover, when spreads widen (default 15 before and 15 after);
- `MaxCyclesPerDay` reached, daily profit or loss lock, account guard lock, or license lease expired;
- stale quotes, spread above limits, or disconnection.

Before the weekend close, `FridayFlatMinutes` (default 30) blocks new baskets and, if `CloseBeforeWeekend=true` (default true), closes open baskets so no position is carried through a weekend gap.

No setting can raise trade frequency beyond these limits; the number of cycles is a risk control and must never be tuned for referral volume.

### Signal quality score

Every candidate entry gets a score from 0 to 100, and the EA only trades when the score is at or above `MinSignalScore`. The score is a filter that cuts out weaker setups. It does not make a trade likely to win, and no part of the product may describe it as a probability of profit.

The base signal from v1 (trend alignment plus the EMA cross and RSI band) must hold first; the score then rates its quality:

| Component | Points | How it is measured (completed bars only) |
| --- | --: | --- |
| Trend strength | 0 to 20 | M15 and M5 EMA alignment plus H1 EMA agreeing; distance between fast and slow EMA in ATR units |
| Momentum | 0 to 15 | RSI inside the band and rising (long) or falling (short); last closed bar body at least `MinBodyATR` of ATR |
| Volatility regime | 0 to 15 | Current ATR percentile over the last 20 trading days: full points between the 25th and 80th percentile, zero below the 10th or above the 95th (too quiet or too chaotic) |
| Tick-volume surge | 0 to 15 | Closed-bar tick volume divided by its 20-bar average: 1.0 or less = 0, 1.5 = 8, 2.0 or more = 15. MT5 gives broker tick volume, not exchange volume; treat it as an activity measure only |
| Session | 0 to 10 | London and New York overlap = 10, London or New York alone = 7, Asia = 3; rollover window = blocked anyway |
| Spread cost | 0 to 10 | Spread as a fraction of ATR: lower is better |
| Room to target | 0 to 15 | Distance from entry to the nearest recent swing high (long) or low (short) over 50 M5 bars, compared with the basket target distance |

Rules:

- Weights and thresholds are inputs (`Score_*`), validated to sum to 100, with separate defaults for gold and silver.
- Defaults: `MinSignalScore` 65 for gold and 70 for silver. These are starting points to calibrate on demo, not tested values.
- The admin sets the minimum allowed `MinSignalScore` per metal; users can raise it but not lower it below the admin minimum.
- Every scored candidate (taken or rejected) is logged with each component to `events.jsonl` as `SIGNAL_SCORED`, sampled to at most one per metal per bar. This data is how the score is calibrated: the admin analytics page shows the actual win rate and expectancy by score bucket, and weights are only changed after walk-forward testing on that data.
- Score is frozen at basket start and stored on the basket.

### Confidence sizing

Lot size can scale with signal quality, but only downward from the per-basket risk budget, never above it. A high-volume, high-score setup can use up to the full budget; weaker qualifying setups use less.

| Score above `MinSignalScore` | Share of `MaxBasketRiskPct` used |
| --- | --: |
| 0 to 9 points | 50% |
| 10 to 19 points | 75% |
| 20 points or more | 100% |

- `ConfidenceSizing` input: `ON` (table above) or `OFF` (always 100% of the budget once the score qualifies, which is v1 behaviour). Admin chooses the default and whether users may change it.
- The result still goes through every v1 and v2 check: OrderCalcProfit loss-to-stop, volume rounded down, `MaxTotalLots`, combined exposure cap, account guard and margin checks. Whichever limit is smallest wins.
- The multiplier is fixed at basket start; adds in profit use the same share. Sizing never rises after a loss, never rises within a losing basket, and never depends on previous basket results. This is not martingale and must not become it.

### Entry timing

The EA aims to act on a qualifying setup within one second of the bar close, but spread, news, session, risk and exposure checks always win. A missed trade is acceptable; an unsafe one is not.

- Use `EventSetMillisecondTimer(250)` so a new M5 bar on the non-chart symbol is detected within a quarter of a second, not on the next 1-second tick.
- Pre-compute indicators, score inputs, stop distance and candidate volume during the bar, so at bar close only the final check and `OrderSend` remain.
- Log entry latency (bar close to order send, and order send to fill) for every entry; target p95 under 1,000 ms on a VPS near the broker.
- `EntryMode` input: `BAR_CLOSE` (default) evaluates on completed M5 bars as in v1. `INTRABAR` (opt-in, admin can disable) allows an early entry inside a forming M5 bar when the higher-timeframe trend and the last completed M1 bar confirm the cross and the tick-volume surge, and the score uses only completed M1 and M5 data. `INTRABAR` must be demo-tested separately, because it typically trades more often with more false signals.
- No pending orders, no entries chasing price beyond `MaxDeviationPoints`, and no retries that open a second position after an ambiguous result (reconcile first, as in v1).

### Risk control layers

Four layers decide every setting, and a lower layer can never exceed the one above it:

| Layer | Who sets it | Where | Example |
| --- | --- | --- | --- |
| 1. EA hard limits | Developer, compiled in | `HardLimits.mqh` | MaxBasketRiskPct never above 1.0 |
| 2. Admin bounds | Admin | Admin > Risk bounds | Users may choose MaxBasketRiskPct 0.1 to 0.5 |
| 3. Admin defaults and locks | Admin | Admin > Risk bounds, Presets | Default 0.25; "locked" means users cannot change it |
| 4. User settings | User | Account > Settings | User picks 0.3 within 0.1 to 0.5 |

Admin bounds can be set globally, per metal and per account (an override for a specific user, with a reason, audited). When the admin tightens a bound, the backend clamps every user setting that falls outside it, issues a new settings version, and notifies the affected users. The EA clamps again on arrival, so a backend error cannot push a setting past layer 1.

### Other brokers (paid path)

Paid users may be on any MT5 broker. The EA keeps the same safety rules everywhere, and the checker script stops most problems before payment.

- **Netting accounts are not supported at launch.** MetalBasket's baskets rely on separate tickets, each with its own stop. On a netting account, adds would merge into one position and the stop would be replaced on every add, which breaks the "never widen a stop" and per-position ownership rules. The checker blocks payment for netting accounts, and the EA still rejects them at init with a clear message. A netting mode (one net position per metal, adds only in profit, stop only ever tightened) is a possible later version, built and tested separately.
- **Symbol names.** `SymbolResolver.mqh` tries the input name, then common aliases (`GoldAliases` default `XAUUSD,GOLD,XAUUSDm,XAUUSD.`; `SilverAliases` default `XAGUSD,SILVER,XAGUSDm,XAGUSD.`), then any symbol whose base is XAU or XAG and quote is the account currency or USD, with any suffix. Ambiguous results fail closed and ask for an explicit symbol input.
- **Specs differ.** Contract size, tick value, digits, minimum lot, stops level, freeze level, filling mode and trading sessions are always read from the symbol, never assumed. Presets in price units (`MaxSpreadPrice`) are converted from ATR-relative limits when the broker's digits differ, and the EA logs the values it actually uses.
- **Account currency.** All risk maths is in account currency via `OrderCalcProfit`; non-USD accounts are supported.
- **Commission models.** Unknown commission posting is logged and reconciled as in v1; baskets are reported net of whatever the broker posts.
- **Server binding.** The license is bound to the MT5 login and server that were paid for. Moving to a different account needs a new payment or an admin transfer (audited).

**MetalLink companion EA** (`Experts/MetalBasket/MetalLink.mq5`): inputs `ApiBaseUrl`, `DeviceToken` (one-time pairing code), `HeartbeatSeconds=10`, `TimeoutMs=3000`. On first run it exchanges the pairing code for a device ID and device secret, stored in a file in the terminal's common folder with the account login in the file name. It never reads or sends the MT5 password, server password or investor password. It is disabled in the Strategy Tester.

**Per-metal presets** (unvalidated engineering starting points for demo testing, not recommendations; percentages in percentage points):

| Input | Gold cons. | Gold bal. | Gold aggr. | Silver cons. | Silver bal. | Silver aggr. |
| --- | --: | --: | --: | --: | --: | --: |
| MaxPositions | 2 | 3 | 5 | 2 | 3 | 4 |
| MaxBasketRiskPct | 0.25 | 0.5 | 1.0 | 0.2 | 0.4 | 0.75 |
| BasketTargetPct | 0.15 | 0.25 | 0.5 | 0.12 | 0.2 | 0.4 |
| DailyLossLimitPct | 1 | 1.5 | 2 | 0.75 | 1.25 | 1.75 |
| DailyProfitTargetPct | 0.5 | 0.75 | 1 | 0.4 | 0.6 | 0.8 |
| CooldownSeconds | 120 | 60 | 30 | 180 | 90 | 45 |
| MaxCyclesPerDay | 5 | 10 | 15 | 4 | 8 | 12 |
| StopATRMultiplier | 2.0 | 2.0 | 2.0 | 2.5 | 2.5 | 2.5 |
| MinEntrySpacingATR | 0.15 | 0.15 | 0.15 | 0.2 | 0.2 | 0.2 |
| MaxSpreadATRRatio | 0.10 | 0.10 | 0.10 | 0.12 | 0.12 | 0.12 |
| MaxSpreadPrice (quote units) | 0.50 | 0.50 | 0.50 | 0.04 | 0.04 | 0.04 |
| MaxTotalLots | 0.10 | 0.10 | 0.10 | 0.05 | 0.05 | 0.05 |

**Account and combined presets:**

| Input | Conservative | Balanced | Aggressive |
| --- | --: | --: | --: |
| AccountDailyLossLimitPct | 1.5 | 2.5 | 3.5 |
| AccountDailyProfitTargetPct | 0.75 | 1.25 | 1.75 |
| AccountMaxPeakDrawdownPct | 4 | 5 | 6 |
| MaxCombinedOpenRiskPct | 0.4 | 0.8 | 1.5 |
| MaxCombinedNotionalPct | 200 | 400 | 600 |
| MaxConcurrentBaskets | 1 | 2 | 2 |
| MinMarginLevelPct | 300 | 300 | 250 |
| MaxMarginUsagePct | 15 | 20 | 25 |

Hard maximums compiled into the EA (`HARD_MAX_*`), which no preset or remote setting can exceed: MaxBasketRiskPct 1.0, AccountDailyLossLimitPct 5, AccountMaxPeakDrawdownPct 10, MaxCombinedOpenRiskPct 2.0, MaxPositions 5, MaxCombinedNotionalPct 1000. Silver's MaxSpreadPrice must be checked against PU Prime's actual XAGUSD quote digits on demo before use.

**Preset files:** `presets/gold_{conservative,balanced,aggressive}.set` (silver disabled), `presets/silver_{…}.set` (gold disabled), `presets/both_{…}.set`, and `presets/tester_{gold,silver,both}.set`. The platform's settings page maps to the same names.

**New and changed files:**

```text
mql5/MQL5/Experts/MetalBasket/MetalBasket.mq5
mql5/MQL5/Experts/MetalBasket/MetalLink.mq5
mql5/MQL5/Include/MetalBasket/
  Config.mqh Types.mqh HardLimits.mqh SymbolResolver.mqh MetalContext.mqh
  Indicators.mqh Signals.mqh Risk.mqh AccountGuard.mqh ExposureCap.mqh
  Execution.mqh Basket.mqh Calendar.mqh StateStore.mqh RemoteConfig.mqh
  License.mqh Telemetry.mqh Dashboard.mqh Notifications.mqh Json.mqh Hmac.mqh
mql5/MQL5/Scripts/MetalBasket/RunUnitTests.mq5
```

**Extra tests for v2** (in addition to all v1 tests): symbol suffix resolution; silver contract size and tick value math; combined risk cap reduces then skips volume; `MaxConcurrentBaskets=1` blocks second metal; both metals signal on one bar; account daily loss closes both baskets; peak drawdown halts both; per-metal HALTED does not stop the other metal's exits; bad HMAC, replayed version and out-of-bounds remote settings are rejected; remote stop ignored when `AllowRemoteStop=false`; lease expiry blocks entries but not exits; backend unreachable for 24 hours with no change in trading behaviour; MetalLink crash or removal has no effect on MetalBasket.

## Data model

PostgreSQL via Prisma, all IDs are `cuid2` strings, all timestamps `timestamptz` in UTC, money as `Decimal(18,2)` in account currency with the currency code stored beside it. Every table that belongs to a user is queried through a helper that enforces `userId = session.userId` unless the caller is an admin.

| Table | Key fields | Notes |
| --- | --- | --- |
| `User` | email, name, role (`USER`, `SUPPORT`, `ADMIN`), country, status (`ONBOARDING`, `ACTIVE`, `SUSPENDED`), totpSecretEnc, lastLoginAt | Auth.js tables (`Account`, `Session`, `VerificationToken`) sit beside it |
| `ConsentRecord` | userId, kind (`TERMS`, `PRIVACY`, `RISK`, `REFERRAL_DISCLOSURE`, `LIVE_RISK`), version, acceptedAt, ip | Append-only |
| `ReferralConfig` | broker (`PU_PRIME`), referralUrl, ibCode, disclosureText, instructionsMarkdown, active, updatedById | One active row; changes logged in `AuditLog` |
| `TradingAccount` | userId, broker, mt5Login, mt5Server, accountType (`DEMO`, `LIVE`), currency, referralStatus (`NOT_SUBMITTED`, `PENDING`, `VERIFIED`, `REJECTED`, `REVOKED`), verifiedById, verifiedAt, rejectionReason, liveApprovedAt, status, accessPath (REFERRAL, PAID), brokerName, marginMode (HEDGING, NETTING) from the checker or EA, goldSymbol, silverSymbol (`ACTIVE`, `DISABLED`) | Unique (broker, mt5Server, mt5Login). Max accounts per user from admin setting (default 3) |
| `IbClientImport` | uploadedById, source (`CSV`, `MANUAL`), fileName, rowCount, matchedCount, createdAt | One row per upload of the PU Prime IB client list |
| `IbClientRow` | importId, mt5Login, mt5Server, clientName (optional), openedAt | Used to auto-suggest matches; the admin still confirms |
| `Device` | tradingAccountId, pairingCodeHash, pairingExpiresAt, deviceSecretEnc, status (`PENDING`, `PAIRED`, `REVOKED`), eaVersion, linkVersion, terminalBuild, lastSeenAt, lastIp | One paired device per trading account |
| `RiskBounds` | scope (`GLOBAL` or tradingAccountId), param, metal, min, max, default, locked, reason | Admin-set bounds that user settings must sit inside; never wider than EA hard limits; per-account overrides need a reason |
| `SettingsDocument` | tradingAccountId, version, profile, json, signature, createdById, createdAt, appliedVersion, appliedAt | Versioned; EA reports `appliedVersion` in heartbeat |
| `ControlCommand` | tradingAccountId, type (`PAUSE`, `RESUME`, `STOP_BASKET`), scope (`ALL`, `XAU`, `XAG`), nonce, issuedById, issuedByRole, expiresAt, status (`PENDING`, `DELIVERED`, `APPLIED`, `REJECTED`, `EXPIRED`), eaResult | Delivered via heartbeat response, acknowledged via events |
| `FleetControl` | killSwitchActive, reason, setById, setAt | Singleton; mirrored in Redis for fast reads |
| `AccountStatus` | tradingAccountId (PK), lastSeenAt, equity, balance, marginLevel, guardState, goldState, silverState, dailyPnl, drawdownPct, openRiskPct, linkHealth (`ONLINE`, `STALE`, `OFFLINE`), lastError | Latest snapshot, one row per account, updated every heartbeat |
| `TelemetrySnapshot` | tradingAccountId, receivedAt, eaTime, json | Partitioned by day, kept 30 days, then rolled into `DailyStat` |
| `LivePosition` | tradingAccountId, positionId, basketCycleId, symbol, direction, volume, openPrice, sl, tp, profit, swap, openedAt | Replaced wholesale on each heartbeat |
| `Basket` | tradingAccountId, cycleId, metal (`XAU`, `XAG`), direction, openedAt, closedAt, positionsCount, maxLots, netPnl, commission, swap, slippagePts, exitReason, signalScore, scoreComponents (json), sizingShare, initialRiskBudget, entryLatencyMs, entryMode | Built from trade events |
| `TradeEvent` | tradingAccountId, eventId (idempotency key), seq, type, eaTime, receivedAt, json | Unique (tradingAccountId, eventId) |
| `DailyStat` | tradingAccountId, date (broker day), metal, cycles, wins, losses, netPnl, maxDrawdownPct, newsBlockedMinutes, grossProfit, grossLoss, startEquity, endEquity, netDeposits, maxConsecWins, maxConsecLosses | Nightly rollup |
| `Notification` | userId, type, severity (`INFO`, `WARNING`, `CRITICAL`), title, body, link, channel (`IN_APP`, `EMAIL`), readAt |  |
| `NotificationPreference` | userId, type, inApp, email |  |
| `SupportTicket` | userId, tradingAccountId (optional), subject, category, status (`OPEN`, `WAITING_ON_USER`, `RESOLVED`), priority, assignedToId |  |
| `TicketMessage` | ticketId, authorId, body, attachments, internal (bool) | Internal notes hidden from users |
| `Announcement` | title, body, severity, audience (`ALL`, `LIVE`, `DEMO`), startsAt, endsAt | Banner and notification centre |
| `AuditLog` | actorId, actorRole, action, targetType, targetId, before, after, ip, userAgent, createdAt | Append-only; no update or delete permission for the app's DB role |
| `AppSetting` | key, value | `MIN_DEMO_DAYS_BEFORE_LIVE`, `MAX_ACCOUNTS_PER_USER`, `BLOCKED_COUNTRIES`, `LEASE_HOURS`, `REFERRAL_GATE_ENABLED` |

**Paid access tables.** `referralStatus` applies only to `accessPath = REFERRAL`; paid accounts get access from a confirmed `Payment`. One payment licenses one MT5 account.

| Table | Key fields | Notes |
| --- | --- | --- |
| `Payment` | userId, tradingAccountId, method (`STRIPE`, `USDT`), amount, currency (`USD`, `USDT`), status (`PENDING`, `NEEDS_REVIEW`, `AWAITING_TOPUP`, `CONFIRMED`, `REJECTED`, `REFUNDED`, `DISPUTED`), stripeCheckoutSessionId, stripePaymentIntentId, network, txHash, fromAddress, toAddress, tokenContract, onchainAmount, confirmations, blockTime, autoVerifyResult, reviewedById, reviewedAt, reason | Unique txHash and unique stripePaymentIntentId, so one transfer can never unlock two accounts |
| `CompatibilityCheck` | userId, checkCode, mt5Login, server, marginMode, goldSymbol, silverSymbol, contractSizes, minLots, result (`COMPATIBLE`, `WARNING`, `UNSUPPORTED`), createdAt | Parsed from the checker's code; signed by the script with a fixed public key pair so it cannot be hand-edited casually |
| `StripeEvent` | eventId, type, receivedAt, processedAt | Webhook idempotency |

New `AppSetting` keys: `PAID_ACCESS_ENABLED`, `PAID_PRICE_USD` (default 50), `STRIPE_PRICE_ID` or `STRIPE_PAYMENT_LINK_URL`, `USDT_NETWORK`, `USDT_WALLET_ADDRESS`, `USDT_MIN_CONFIRMATIONS`, `USDT_AUTO_VERIFY`. Journey: `ONBOARDING -> COMPATIBILITY_CHECKED -> PAYMENT_PENDING -> PAID -> device paired -> DEMO -> LIVE`.

**Hosted plan tables.** `TradingAccount` gains `plan` (`SELF_INSTALL`, `HOSTED`).

| Table | Key fields | Notes |
| --- | --- | --- |
| `HostedCredential` | tradingAccountId, ciphertext, wrappedDataKey, kmsKeyId, createdAt, rotatedAt, lastUsedAt, destroyedAt | No column ever holds plain text; row is crypto-shredded on disconnect |
| `Host` | name, region, provider, status (`HEALTHY`, `UNHEALTHY`, `DRAINING`, `MAINTENANCE`), capacity, cpuPct, ramPct, diskPct, brokerPingMs, windowsBuild, mt5Build, agentVersion, lastSeenAt | Metrics updated every 30 s |
| `HostedInstance` | tradingAccountId, hostId, folderPath, status (`QUEUED`, `STARTING`, `LOGGING_IN`, `RUNNING`, `DEGRADED`, `STOPPING`, `STOPPED`, `CREDENTIALS_INVALID`), startedAt, restartsLast24h, lastRestartReason, memoryMb | One per hosted account |
| `OrchestratorJob` | type (`PROVISION`, `RESTART`, `MOVE`, `DEPROVISION`, `UPDATE_PASSWORD`), instanceId, hostId, status, attempts, error, createdById | Audited when created by a person |

New `AppSetting` keys: `HOSTED_PLAN_ENABLED` (default false until legal sign-off), `HOSTED_FEE_USD` (default 50), `HOSTED_FEE_INTERVAL` (`NONE`, `ONE_TIME`, `MONTHLY`), `HOSTED_MAX_INSTANCES`.

`HOSTED_FEE_INTERVAL` is `MONTHLY` at launch. More keys: `HOSTING_GRACE_DAYS` (default 7), `HOSTING_INVOICE_DAYS_BEFORE` (default 7, when a USDT invoice is issued before the period starts), `CREDENTIAL_RETENTION_DAYS_AFTER_LAPSE` (default 30), `STRIPE_HOSTING_PRICE_ID`.

| Table | Key fields | Notes |
| --- | --- | --- |
| `HostingSubscription` | tradingAccountId, method (`STRIPE`, `USDT`), status (`ACTIVE`, `PAST_DUE`, `GRACE`, `SUSPENDED`, `CANCELLED`), priceUsd, currentPeriodStart, currentPeriodEnd, cancelAtPeriodEnd, stripeSubscriptionId, graceEndsAt | One per hosted account |
| `HostingInvoice` | subscriptionId, periodStart, periodEnd, amountUsd, status (`OPEN`, `PAID`, `OVERDUE`, `VOID`), dueAt, paymentId, stripeInvoiceId | USDT invoices are paid through a `Payment` row with the same tx-hash checks; Stripe invoices mirror Stripe |

**User journey states** (derived, shown in the dashboard and admin):

```text
ONBOARDING: consented -> referral link opened -> MT5 login submitted
PENDING_VERIFICATION: admin checks IB client list
VERIFIED: EA download unlocked -> device paired -> DEMO running
LIVE_ELIGIBLE: >= MIN_DEMO_DAYS of demo telemetry
LIVE: live account verified + live risk consent + EA AllowLiveTrading
REJECTED or REVOKED: EA lease not renewed, entries stop within LEASE_HOURS
```

## API

Two surfaces: the EA ingest API on `api.<domain>` (Fastify, used only by MetalLink) and the web app API on `app.<domain>` (Next.js route handlers and server actions, used only by the browser). All request and response bodies are validated with zod schemas from `packages/shared`; the same schemas generate the MQL5 field list in `docs/TELEMETRY_SCHEMA.md`.

**EA ingest API**

Authentication after pairing: headers `X-Device-Id`, `X-Timestamp` (unix seconds), `X-Signature` = hex `HMAC-SHA256(deviceSecret, timestamp + "\n" + method + "\n" + path + "\n" + sha256(body))`. Reject if the clock skew is over 300 s, the signature is wrong, or the device is revoked. Rate limit 1 request per 3 s per device for heartbeat, 10 per minute for events.

| Method and path | Purpose | Body | Response |
| --- | --- | --- | --- |
| `POST /v1/ea/pair` | Exchange a one-time pairing code for device credentials | `{ pairingCode, mt5Login, mt5Server, accountType, eaVersion, linkVersion, terminalBuild }` | `{ deviceId, deviceSecret }` shown once. Fails if the login does not match the verified `TradingAccount`, if the code expired (15 min) or was used |
| `POST /v1/ea/heartbeat` | Telemetry snapshot every 10 s | snapshot (below) | control envelope (below) |
| `POST /v1/ea/events` | Ordered trade and state events | `{ events: [{ eventId, seq, type, eaTime, data }] }`, max 200 | `{ acceptedThroughSeq }`; duplicates are ignored |
| `GET /healthz` | Uptime monitor |  | `200 ok` |

Heartbeat snapshot (trimmed example):

```json
{
  "schema": 1,
  "eaTime": "2026-12-10T17:40:12Z",
  "account": { "login": "12345678", "server": "PUPrime-Demo", "mode": "DEMO", "currency": "USD",
    "balance": 10000.00, "equity": 10012.40, "marginLevelPct": 2450.1, "tradeAllowed": true },
  "guard": { "state": "OK", "dailyPnl": 12.40, "dailyLossLimit": -150.00, "peakDrawdownPct": 0.4,
    "combinedOpenRiskPct": 0.21, "combinedNotionalPct": 88.0, "licenseExpiresAt": "2026-12-13T17:40:00Z" },
  "metals": [
    { "metal": "XAU", "symbol": "XAUUSD.s", "enabled": true, "state": "MANAGING", "paused": false,
      "blockReason": null, "spread": 0.18, "cycleId": "XAU-20261210-0007", "direction": "BUY",
      "positions": [{ "id": "884421", "volume": 0.02, "open": 2650.10, "sl": 2641.30, "profit": 7.20, "swap": 0 }],
      "basketPnl": 12.40, "basketTarget": 15.00, "basketStop": -25.00, "cyclesToday": 4, "nextNews": "2026-12-10T19:00:00Z" },
    { "metal": "XAG", "symbol": "XAGUSD.s", "enabled": true, "state": "IDLE", "paused": false,
      "blockReason": "NEWS_BLACKOUT", "spread": 0.021, "positions": [], "cyclesToday": 2 }
  ],
  "settings": { "appliedVersion": 7, "profile": "both_conservative" },
  "lastError": null,
  "versions": { "ea": "2.0.0", "link": "2.0.0", "terminal": 4410 }
}
```

(Prices above are made-up examples for the shape of the data only.)

Control envelope returned by the heartbeat:

```json
{
  "serverTime": "2026-12-10T17:40:12Z",
  "lease": { "expiresAt": "2026-12-13T17:40:12Z" },
  "runState": { "fleetPaused": false, "accountPaused": false, "metalPaused": { "XAU": false, "XAG": false } },
  "settings": { "version": 8, "doc": { "profile": "both_conservative", "XAU": { "MaxBasketRiskPct": 0.25 }, "account": { "AccountDailyLossLimitPct": 1.5 } } },
  "command": { "nonce": "c_9f2…", "type": "STOP_BASKET", "scope": "XAG", "expiresAt": "2026-12-10T17:41:12Z" },
  "signature": "hex HMAC-SHA256(deviceSecret, canonical JSON of everything above)"
}
```

Event types: `BASKET_OPENED`, `POSITION_FILLED`, `POSITION_ADDED`, `POSITION_CLOSED`, `BASKET_CLOSED`, `GUARD_TRIPPED`, `STATE_CHANGED`, `ENTRY_BLOCKED` (sampled, at most 1 per reason per 5 min), `SETTINGS_APPLIED`, `SETTINGS_REJECTED`, `COMMAND_APPLIED`, `COMMAND_REJECTED`, `RECOVERY_ENTERED`, `HALTED`, `LICENSE_EXPIRED`, SIGNAL\_SCORED (score and components, taken or rejected), BALANCE\_OPERATION (deposits and withdrawals, for time-weighted returns), `ERROR`.

**Web app API** (session cookie auth, CSRF protection on mutations, role checks in a shared `requireRole()` helper):

| Area | Endpoints (route handlers or server actions) |
| --- | --- |
| Onboarding | `GET /api/referral` (active link and instructions), `POST /api/consents`, `POST /api/accounts` (submit MT5 login and server), `POST /api/accounts/:id/pairing-code`, `GET /api/downloads/ea` (signed, expiring URL; only for verified users) |
| Dashboard | `GET /api/accounts`, `GET /api/accounts/:id/status`, `GET /api/accounts/:id/positions`, `GET /api/accounts/:id/baskets?metal&from&to&cursor`, `GET /api/accounts/:id/daily-stats`, GET /api/accounts/:id/performance?metal&from&to, GET /api/accounts/:id/performance/export?format=csv\|pdf, `GET /api/stream/accounts/:id` (SSE) |
| Controls | `POST /api/accounts/:id/commands` `{ type, scope }` (STOP needs a fresh 2FA or email-code step-up within 5 min), `GET /api/accounts/:id/settings`, `PUT /api/accounts/:id/settings` (validated against `RiskBounds`), `POST /api/accounts/:id/go-live` |
| Notifications and support | `GET/PATCH /api/notifications`, `GET/PUT /api/notification-preferences`, `GET/POST /api/tickets`, `POST /api/tickets/:id/messages` |
| Admin | `GET /api/admin/users?query&status`, `PATCH /api/admin/users/:id`, `GET /api/admin/verifications?status=PENDING`, `POST /api/admin/verifications/:accountId` `{ decision, reason }`, `POST /api/admin/ib-imports` (CSV upload), `GET/PUT /api/admin/referral`, `GET /api/admin/fleet`, `GET /api/admin/accounts/:id`, `POST /api/admin/accounts/:id/pause`, `POST /api/admin/kill-switch` `{ active, reason }` (2FA step-up), `GET/PUT /api/admin/risk-bounds`, `GET/PUT /api/admin/settings`, `GET /api/admin/audit-log`, GET /api/admin/performance?metal&from&to&preset&eaVersion, `POST /api/admin/announcements`, ticket assignment endpoints |

Every mutating admin endpoint writes an `AuditLog` row in the same database transaction as the change.

**Payment endpoints:**

| Method and path | Purpose |
| --- | --- |
| `POST /api/compatibility-checks` | Submit the checker code; returns the parsed result |
| `POST /api/payments/stripe/checkout` | Create a Stripe Checkout Session (mode `payment`, price from settings, metadata userId and tradingAccountId); returns the redirect URL. Blocked if the check is `UNSUPPORTED` |
| `POST /api/webhooks/stripe` | Verify the Stripe signature, store the event ID, handle `checkout.session.completed`, `charge.refunded`, `charge.dispute.created`. If the admin uses a fixed Payment Link instead, match by `client_reference_id` set to the account ID |
| `GET /api/payments/usdt/instructions` | Network, address, amount |
| `POST /api/payments/usdt` | Submit `{ tradingAccountId, txHash }`; starts verification |
| `GET /api/payments/:id` | Status polling for the payment step |
| `GET /api/admin/payments`, `POST /api/admin/payments/:id/decision`, `POST /api/admin/payments/:id/refund`, `GET/PUT /api/admin/payment-settings` | Admin queue and settings, audited |

**USDT auto-verify job** (runs every minute for up to 30 minutes per submission, then hands over to admin review): fetch the transaction from a block explorer API for the configured network (TronGrid for TRC20, an Etherscan-compatible API for ERC20; keys in env), and confirm all of: the token contract is the official USDT contract for that network (constant in code, not a setting); the recipient is the configured wallet; the amount is at least the price; confirmations are at least the setting; the block time is after the payment record was created; and the txHash was never used before. Any failed check sets `NEEDS_REVIEW` with the reason. Never trust amounts typed by the user.

**Hosted plan endpoints:**

| Method and path | Purpose |
| --- | --- |
| `POST /api/accounts/:id/hosted` | Body `{ password, presetName }` plus step-up and `HOSTED_AUTHORISATION` consent; encrypts and stores the credential, creates a `PROVISION` job. Login and server come from the verified account |
| `GET /api/accounts/:id/hosted` | Instance status timeline, host region, uptime, ping (never the password) |
| `PUT /api/accounts/:id/hosted/password` | Replace the credential, triggers `UPDATE_PASSWORD` |
| `DELETE /api/accounts/:id/hosted` | Disconnect and delete credentials, body `{ openPositions: "WAIT_UNTIL_FLAT" or "CLOSE_NOW" }`, step-up |
| `GET /api/admin/hosts`, `GET /api/admin/hosts/:id`, `POST /api/admin/hosts/:id/drain`, `POST /api/admin/instances/:id/restart`, `POST /api/admin/instances/:id/move`, `GET /api/admin/jobs` | Admin fleet operations, audited; no endpoint returns credentials |
| Agent API (orchestrator, mutual TLS): `POST /v1/agent/heartbeat`, `GET /v1/agent/jobs`, `POST /v1/agent/jobs/:id/result`, `POST /v1/agent/instances/:id/status` | Host agents pull work and report; decryption happens on the host via the KMS, never through this API |

**Hosting billing endpoints:** `POST /api/accounts/:id/hosting/checkout` (Stripe subscription Checkout), `POST /api/accounts/:id/hosting/portal` (Stripe Customer Portal session for card update and cancel), `POST /api/accounts/:id/hosting/cancel` and `/resume`, `GET /api/accounts/:id/hosting/invoices`, `POST /api/hosting-invoices/:id/usdt` (tx hash). The Stripe webhook also handles `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated` and `customer.subscription.deleted`. A daily billing job issues USDT invoices, sends reminders, moves subscriptions into and out of grace, and triggers the safe-stop job when grace ends; every transition is logged and notified.

## Security

The platform stores no MT5 passwords except hosted-plan credentials (envelope-encrypted, decryptable only by host agents), and has no code path that places, modifies or closes a trade except the bounded, user-initiated, opt-in STOP command described in the architecture section.

| Area | Requirement |
| --- | --- |
| Credentials | The only place an MT5 master password is accepted is the hosted-plan connect form. Never accept MT5, investor or broker portal passwords anywhere else (other forms, tickets, chat). Support ticket form warns against pasting passwords and a server-side filter flags messages that look like one. |
| Secrets at rest | Device secrets and TOTP secrets encrypted with AES-256-GCM using a key from the host's secret manager (`APP_ENCRYPTION_KEY`, rotatable via key ID prefix). Pairing codes stored only as SHA-256 hashes. |
| Auth | Magic link and Google sign-in; sessions are HTTP-only, Secure, SameSite=Lax cookies, 7-day expiry. TOTP 2FA mandatory for `ADMIN` and `SUPPORT`, optional but encouraged for users. Step-up re-auth (2FA or emailed 6-digit code) within the last 5 minutes for STOP, go-live, kill switch, role changes and referral link changes. |
| Authorization | Every query scoped by owner via a shared data-access layer; admin routes under `/admin` guarded in middleware and again in each handler. Support role can read users and tickets but cannot change risk bounds, referral config or kill switch. |
| EA channel | HMAC-signed requests both ways, timestamp skew limit, replay protection (nonce cache in Redis for commands, monotonic settings versions), TLS only. Device revocation takes effect on the next heartbeat. |
| Remote control limits | Commands limited to PAUSE, RESUME, STOP\_BASKET. Admins can only PAUSE. EA re-validates every command and clamps every setting to compiled hard limits, so a compromised backend still cannot raise risk past those limits or open trades. |
| Web security | CSP with nonces, HSTS, X-Frame-Options DENY, CSRF tokens on mutations, rate limits on auth and support endpoints, zod validation on every input, Prisma parameterised queries only. |
| Uploads | IB client CSV: max 5 MB, parsed server-side, never executed or stored publicly. Ticket attachments: images and PDF only, 10 MB, stored in a private bucket with signed URLs. |
| EA download | Served from a private bucket via 10-minute signed URLs, only to verified users; SHA-256 checksum shown on the download page. |
| Audit | Append-only `AuditLog` for every admin action, settings change, command, verification decision, login from a new device and role change. |
| Logging | Structured logs with request IDs; redact tokens, signatures, emails in error traces and full IPs after 30 days. |
| Dependencies | Lockfile committed, Renovate or Dependabot on, `pnpm audit` in CI. |
| Backups | Daily DB backups with point-in-time recovery; restore tested before launch. |

**Payment security:** no card data touches our servers (Stripe Checkout only); Stripe webhook signatures verified and events processed idempotently; the USDT wallet is a receive-only address whose private key never touches the platform; wallet address changes need step-up, are audited and alert every admin; the official USDT token contracts are hard-coded; a tx hash or payment intent can unlock only one account.

**Hosted fleet security:** KMS envelope encryption with decrypt rights only for host agent identities and every decrypt logged; credentials never in logs, error reports, backups in plain text, or support tools; hosts with no inbound internet access, reached only through a bastion with MFA and just-in-time approval, RDP sessions recorded; BitLocker on instance volumes; each instance folder ACL'd to the terminal account; agent to orchestrator over mutual TLS with short-lived certificates; Windows Defender and patching on the canary-first schedule; an alert if any instance's terminal logs in to an account other than the one it was provisioned for.

## Design system

The look is calm, dark-first and data-dense: a trading tool people check many times a day, so numbers are easy to scan, risk states are impossible to miss, and nothing looks like a casino. Build it as tokens in `packages/ui/tokens.css` (CSS variables) mapped into Tailwind, with light mode supported from day one.

**Colour tokens (dark / light):**

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--bg` | `#0B0D10` | `#FFFFFF` | Page background |
| `--surface` | `#12161B` | `#F7F8FA` | Cards, tables |
| `--surface-2` | `#1A2028` | `#EEF1F4` | Hover, nested panels |
| `--border` | `#232B35` | `#DDE2E8` | Dividers, inputs |
| `--text` | `#E7ECF2` | `#0F1720` | Primary text |
| `--text-muted` | `#8A97A6` | `#5B6776` | Labels, help text |
| `--gold` | `#D4A537` | `#A97C12` | Gold metal accent, primary brand |
| `--silver` | `#A9B4C2` | `#6B7684` | Silver metal accent |
| `--primary` | `#D4A537` | `#A97C12` | Primary buttons and focus ring |
| `--profit` | `#2BB673` | `#118A52` | Positive P&L |
| `--loss` | `#E5484D` | `#C9353A` | Negative P&L, destructive actions |
| `--warning` | `#F5A524` | `#B26A00` | Guards near limit, stale data |
| `--info` | `#3B82F6` | `#1D5FD1` | Neutral notices |

Never rely on colour alone: P&L always shows a sign (+/−) and state badges always carry a word and an icon. All text pairs meet WCAG AA contrast (4.5:1 body, 3:1 large).

**Type:** Inter for UI, JetBrains Mono for prices, lots and IDs, with `font-variant-numeric: tabular-nums` on every number. Scale: 12 / 14 (body) / 16 / 20 / 24 / 32 / 48 (landing hero). Weights 400, 500, 600.

**Spacing and shape:** 4 px base grid (4, 8, 12, 16, 24, 32, 48, 64). Radius 6 px for inputs and buttons, 10 px for cards, full for badges. Shadows only on overlays (menus, dialogs, toasts). Motion 150 to 200 ms ease-out; respect `prefers-reduced-motion`; live numbers flash their colour for 600 ms on change, never animate counting.

**Layout:** breakpoints `sm` 640, `md` 768, `lg` 1024, `xl` 1280. App shell: 240 px left sidebar on `lg`+, collapsible to 64 px icons; on mobile a top bar plus a 5-item bottom tab bar (Overview, Positions, History, Alerts, More). Content max width 1280 px. Admin uses the same shell with a different sidebar and an "Admin" badge in the top bar.

**Core components** (shadcn/ui-based, in `packages/ui`):

| Component | Spec |
| --- | --- |
| `Button` | Variants primary, secondary, ghost, destructive; sizes sm, md, lg; loading state with spinner and disabled; destructive actions always go through `ConfirmDialog` |
| `ConfirmDialog` | Title, consequence sentence, optional type-to-confirm field, optional step-up 2FA field |
| `StatCard` | Label, big number, delta with sign, optional sparkline, "as of" time; skeleton while loading |
| `MetalBadge` | XAU (gold dot) or XAG (silver dot) + symbol name |
| `StateBadge` | Maps EA states: Running (IDLE, MANAGING, ENTERING), Cooling down, Standing aside (news, session closed, rollover), Paused, Daily lock, Recovery, Halted, Offline |
| `LinkHealth` | Dot + "Live", "Last seen 2 min ago" (warning after 60 s), "Offline" (after 5 min) |
| `RiskMeter` | Horizontal bar of used vs limit (daily loss, drawdown, combined risk); turns warning at 70%, loss colour at 90% |
| `DataTable` | TanStack Table: sortable, sticky header, cursor pagination, column chooser on desktop; becomes stacked cards below `md` |
| `PnLText` | Signed, coloured, currency-formatted, tabular |
| `EmptyState` | Icon, one-line explanation, one primary action |
| `ErrorState` | What failed, a retry button, a support link with error reference ID |
| `Stepper` | Onboarding progress, vertical on mobile |
| `Banner` | Page-top notices: kill switch active, license expiring, announcement |
| `Toast` | Bottom right on desktop, top on mobile; success, error, info |
| Charts | Recharts: equity line, daily P&L bars about zero, basket outcome histogram; gridlines `--border`, gold and silver series in their accent colours |

**Universal states every data view must implement:** loading (skeletons shaped like the content, never a blank page or full-page spinner), empty (EmptyState with the next action), error (ErrorState with retry), stale (data older than 60 s greyed with a "Last updated" note), and permission denied (redirect with a toast).

**Voice:** plain, factual, no hype. Say "The bot is standing aside: high-impact USD news at 19:00", not "Protecting your profits!". Never use words such as "guaranteed", "passive income" or "risk-free".

## User flows

The core journey is: sign up, open a PU Prime account through the referral link, submit the MT5 login, get verified by an admin, download and pair the EA, run on demo, then optionally go live. Every other flow hangs off that.

**1. Sign up and referral (user)**

1. Landing page, "Get started free" leads to `/signup`.
2. Enter email (or Google), choose country. Blocked countries see a polite refusal and nothing is stored beyond the email for 24 hours.
3. Accept terms, privacy, risk disclosure and the referral disclosure (four separate unticked checkboxes, links open in a sheet).
4. Magic link email, click, land on `/onboarding` step 1.
5. Step 1 "Open your PU Prime account": admin-written instructions, the referral link button (opens a new tab), the rebate disclosure beside it, and "I already registered with this link".
6. Step 2 "Tell us your MT5 account": MT5 login number, server (dropdown of PU Prime servers maintained by admin plus "Other"), account type (demo or live). Demo accounts are accepted for verification if they were opened under the same PU Prime client profile as a referred live account; otherwise the admin decides.
7. Status becomes "Waiting for verification" with expected time ("usually within 24 hours"), and an email is sent.

**1b. Choose access path (user)**

Right after sign-up, onboarding step 1 asks "Which broker will you use?" with two cards. "PU Prime, opened through our link (free)" continues with flow 1 above. "My own broker ($50 one-time)" continues here:

1. Run the free compatibility check: download the `MetalBasketCheck` MQL5 script (no trading code), run it once on the chart. It reports margin mode (hedging or netting), the gold and silver symbol names it found, contract sizes, minimum lot, stops level and server name, and prints a check code.
2. Paste the check code. The page shows the result: "Compatible" (green), or "Not supported: netting account. Ask your broker for a hedging account." (red, payment blocked), or "Silver not found, gold only" (amber, user must accept before paying).
3. Submit the MT5 login and server (any broker).
4. Pay. Two tabs:
   - **Card (Stripe):** "Pay $50" opens Stripe Checkout with the user ID and account ID in metadata. Return page shows "Confirming payment…" until the `checkout.session.completed` webhook marks the payment confirmed (usually seconds). Cancel returns to this step.
   - **USDT:** shows the amount, the network (for example TRC20), the wallet address as text and QR with a copy button, and a warning to send only USDT on that network. The user submits the transaction hash. The backend checks the chain automatically; if it cannot confirm within 30 minutes, the payment goes to the admin queue.
5. When the payment is confirmed, the license is granted for that MT5 account, a receipt email is sent, and the user continues to Install EA and Pair terminal (flow 3). At pairing, the EA's reported login, server and margin mode must match what was paid for.

**2b. Payment verification (admin)**

1. Stripe payments confirm themselves through the webhook; they appear in the admin Payments list as Confirmed.
2. USDT payments that auto-verify appear as Confirmed with the on-chain details. Those that do not (wrong amount, wrong network, not found, too few confirmations) appear as Needs review with the reason.
3. Admin opens the payment, checks the explorer link, and approves or rejects with a reason. Underpayments can be marked "Awaiting top-up".
4. Refunds and Stripe chargebacks (`charge.refunded`, `charge.dispute.created`) revoke the license; the EA stops new entries when its lease expires.

**2c. Hosting billing ($50 a month by default)**

1. **Start:** the hosted connect flow ends with a billing step before provisioning. Card: Stripe Checkout in `subscription` mode with the hosting price; the terminal is provisioned when `checkout.session.completed` arrives. USDT: the first monthly invoice is shown with the wallet, network and amount; provisioning starts when that payment is confirmed (auto-verify or admin).
2. **Renewal:** Stripe renews automatically (`invoice.paid` extends `currentPeriodEnd`). For USDT, an invoice is issued 7 days before the period ends, with in-app and email reminders at issue, 3 days before, and on the due date.
3. **Missed payment:** Stripe `invoice.payment_failed`, or a USDT invoice unpaid at period end, moves the subscription to `GRACE` for 7 days (admin-set). The bot keeps running. The user gets a red banner and emails on day 0, day 3 and day 6 ("Hosting stops on 17 Dec unless paid"), with a pay or update-card link (Stripe Customer Portal for cards).
4. **Grace ends unpaid:** status `SUSPENDED`. The EA is paused for new entries at once; existing baskets keep their stops and close by their own rules. When both baskets are flat (or after 24 hours, whichever is first, then the admin is alerted and the instance waits for flat before stopping, never force-closing positions), the terminal is stopped. The user is told exactly what happened and that open positions, if any, remain on their broker account with stops in place.
5. **Reactivation:** paying the overdue invoice within 30 days re-provisions the same instance from the stored credential. After 30 days the credential is crypto-shredded and the user must reconnect.
6. **Cancel:** the user can cancel any time in Account detail > Device; hosting continues to the period end, then follows the same safe stop as step 4 with no grace period, and the credential is deleted immediately after the stop unless the user chooses to keep it for 30 days.
7. **Switch to self-install:** the user can move at any time; hosting is cancelled at period end and the guide opens on the self-install path.

**2. Referral verification (admin)**

1. Admin uploads the latest IB client list CSV from the PU Prime IB portal (or adds logins manually).
2. Verification queue shows each pending account with an auto-match badge: "Found in IB list (import 10 Dec)" or "Not found".
3. Admin approves or rejects with a reason. Approve unlocks the EA download and emails the user; reject emails the reason and a "Try again" link.
4. A nightly job re-checks verified live accounts against the latest import and flags any that disappear for admin review (no automatic revoke).

**3. Install and pair the EA (user)**

1. Step 3 "Install the EA": download zip, checksum, and an illustrated guide: open MT5 data folder, copy files, restart, allow WebRequest for the API URL, enable Algo Trading.
2. Step 4 "Pair your terminal": generate a pairing code (valid 15 min), paste into MetalLink's `DeviceToken` input, attach MetalBasket to the XAUUSD chart with a demo preset.
3. The page waits on the first heartbeat (live check every 3 s) and shows a success state with the first equity reading. Timeout after 15 min shows a troubleshooting checklist (URL not allowlisted, Algo Trading off, wrong account, firewall).

**4. Go live (user)**

1. Available once the demo account has `MIN_DEMO_DAYS_BEFORE_LIVE` days of telemetry (default 14) and a verified live account is on file.
2. Screen summarises demo results with the hypothetical-results label, the live risk disclosure, a confirmation phrase field and step-up 2FA.
3. Then shows the EA steps the user must do locally: `AllowLiveTrading=true`, `ConfirmLiveAccount=<login>`, conservative live preset.

**5. Pause, resume, stop (user)**

1. Pause (all, gold or silver): one click plus confirm; status shows "Pause requested" until the EA acknowledges, then "Paused". Exits and stops keep working.
2. Resume: only shown when the EA is paused remotely and not locally halted.
3. Stop basket: only shown when the EA reports `AllowRemoteStop=true`; requires step-up; shows progress until the EA confirms flat. If the EA is offline, the dialog says the command will expire in 60 s and tells the user to close positions in MT5 directly.

**6. Change risk settings (user)**

1. Pick a profile per metal (conservative, balanced, aggressive) or customise within admin bounds; sliders show min and max.
2. Review diff, save. Status "Pending: will apply when the gold basket is flat" until the EA reports the new version applied.

**7. Fleet kill switch (admin)**

1. Admin dashboard, "Pause all bots", reason, step-up 2FA.
2. Red banner on every user's dashboard and an email; every EA pauses new entries on its next heartbeat. Fleet view counts acknowledged vs not yet.
3. Release follows the same steps; EAs resume only if the user had not paused them individually.

**8. Account offline (system)**

1. No heartbeat for 5 min: in-app and email alert to the user (max one per 6 hours per account), account shows "Offline" in admin fleet view.
2. Recovery on next heartbeat sends a "Back online" in-app notice only.

**9. Support (user and admin)**

1. User opens Help, searches FAQ, or creates a ticket with category and optional account; diagnostics (EA version, last error, state) are attached automatically with consent.
2. Admin or support replies; user gets email and in-app notification; either side can resolve.

## Screens: UI and UX

There are 37 screens across five areas: public site, auth, onboarding, user app and admin. Each spec gives route, purpose, layout, components, states and mobile behaviour. Every data screen also implements the universal states from the design system (skeleton loading, empty, error with retry, stale).

| Area | Screens |
| --- | --- |
| Public | Landing, FAQ, Risk disclosure, Terms, Privacy |
| Auth | Sign up, Sign in, Check your email, 2FA challenge |
| Onboarding | Onboarding stepper (4 steps + waiting) |
| User app | Overview, Account detail (Live, History, Settings, Device tabs), Positions, Basket history, Performance, Setup guide, Go live, Setup and downloads, Notifications, Support list, Ticket thread, Profile and security |
| Admin | Admin overview, Verification queue, IB client imports, Users, User detail, Fleet, Fleet performance, Payments, Servers, Host detail, Admin account detail, Referral settings, Risk bounds and app settings, Audit log, Support inbox, Announcements |
| System | 404, 500, Maintenance |

### Public site

**Landing** (`/`)

- **Purpose:** explain what the bot does, how access works (free with a PU Prime account opened through our link) and the risks, and get qualified visitors to sign up.
- **Layout, top to bottom:**
  1. Sticky header: logo, links (How it works, Safety, FAQ), "Sign in", primary "Get started free".
  2. Hero: headline "Automated gold and silver scalping that runs on your own MT5 account", one-line subhead, primary CTA, secondary "How it works", and a product screenshot of the dashboard (real UI with demo data, labelled "Demo account"). Under the CTA, in small text: "Trading involves risk of loss. Free with a PU Prime account opened through our referral link."
  3. How it works: 4 numbered steps in a row (Create account, Open PU Prime account with our link, Install EA on MT5, Monitor from your dashboard).
  4. What the bot does: two cards (Gold XAUUSD, Silver XAGUSD) with plain facts: trades in baskets, closes at a target, cools down, waits for a fresh signal, stands aside around high-impact news and when markets close.
  5. Safety by design: 6 tiles (broker-side stop on every trade, daily loss limit, drawdown halt, combined gold and silver cap, no martingale or averaging down, demo first). Each tile has a one-line explanation.
  6. You stay in control: your account, your terminal, we never see your MT5 password, pause from your phone.
  7. Transparency block: "How we are paid": rebate disclosure in plain words, next to an Access and pricing block with two cards: "Free with PU Prime" (account opened through our link) and "Your own broker" (price from admin settings, default $50 one-time, card or USDT).
  8. FAQ preview (5 questions) and link to full FAQ.
  9. Final CTA band.
  10. Footer: full risk disclosure text, links to Terms, Privacy, Risk, contact, company details placeholder, blocked countries note.
- **Components:** Button, Card, Accordion, Badge, screenshot frame.
- **States:** static; CTA shows loading spinner on click.
- **Mobile:** single column; header collapses to logo + menu sheet + "Get started"; steps become a vertical list; tiles 1 per row; sticky bottom CTA bar appears after the hero scrolls out.
- **Rules:** no performance numbers, profit screenshots, testimonials about returns or countdown timers. SEO meta, Open Graph image, and a cookie consent banner if analytics is added.

**FAQ** (`/faq`): grouped accordions (Getting started, PU Prime and referral, The EA, Risk and safety, Data and privacy, Support). Search box filters questions client-side. Empty search shows "No matching questions" plus a contact link. Mobile: full width accordions.

**Risk disclosure, Terms, Privacy** (`/risk`, `/terms`, `/privacy`): long-form legal pages rendered from versioned markdown in `content/legal/<name>/<version>.md`; version and effective date at the top; table of contents on desktop (sticky right column), collapsible on mobile. The version number shown is the one stored in `ConsentRecord`.

### Auth

**Sign up** (`/signup`)

- **Purpose:** create an account and record consents.
- **Layout:** centred card 420 px: logo, title "Create your free account", Google button, divider, email field, country select (searchable), four consent checkboxes (Terms, Privacy, Risk disclosure, Referral disclosure) each with a "Read" link opening a side sheet, primary "Create account". Link to sign in.
- **States:** inline validation on blur; button disabled until all consents ticked; blocked country shows an inline message and disables submit; server error shows an alert inside the card; loading spinner in the button.
- **Mobile:** card becomes full screen with 16 px padding; consents stack with 44 px tap targets.

**Sign in** (`/login`): email field + Google; "Send sign-in link". Rate-limit error: "Too many attempts, try again in 10 minutes". Returning users with 2FA go to the challenge after the link.

**Check your email** (`/verify`): envelope illustration, the email address, "Resend" (disabled for 60 s with countdown), "Use a different email".

**2FA challenge** (`/2fa`): 6-digit code input with auto-advance boxes, "Use a recovery code", error shake and message on a wrong code, lockout after 5 tries for 15 min. Also reused as the step-up dialog inside the app.

### Onboarding

**Onboarding stepper** (`/onboarding`)

- **Purpose:** take a new user from sign-up to a paired demo terminal; it is the only screen they can reach until verified.
- **Layout:** desktop two columns: left 280 px vertical stepper (1 Open PU Prime account, 2 Submit MT5 account, 3 Verification, 4 Install EA, 5 Pair terminal) with done / current / locked states; right the current step content in a card. A "Need help?" link to support on every step.
- **Step 1, Open PU Prime account:** admin-authored instructions (markdown), large "Open PU Prime account" button (referral link, new tab, click logged), disclosure text right under it, checkbox "I registered using this link", Continue.
- **Step 2, Submit MT5 account:** MT5 login (digits only, 5 to 12 characters), server select, account type radio, helper image showing where to find the login in MT5. Submit shows a confirmation summary.
- **Step 3, Verification:** waiting state with clock illustration, submitted details, "usually within 24 hours", option to edit details while pending. Rejected state: reason from admin in a warning alert and "Update details". Verified state: success check, Continue.
- **Step 4, Install EA:** download button (with version and SHA-256), illustrated 6-step guide with screenshots and copy buttons for the API URL, preset picker (recommend `both_conservative` on demo).
- **Step 5, Pair terminal:** "Generate pairing code" shows code in large mono with copy button and a 15:00 countdown; live listener card "Waiting for your terminal…" with pulsing dot; success swaps to "Connected: login 12345678, demo, equity 10,000.00 USD" and "Go to dashboard". Timeout shows a troubleshooting checklist and "New code".
- **States:** each step has loading (skeleton), error (retry), and resume: returning users land on their current step.
- **Mobile:** stepper becomes a horizontal progress bar with "Step 2 of 5" text; content full width. Step 4 notes that MT5 EAs need a Windows PC or VPS, not the MT5 phone app, and offers "Email me these instructions".

**Onboarding with two access paths.** Step 1 becomes "Choose access": two large selectable cards side by side (stacked on mobile). Free card: "PU Prime account opened through our link", "Free", the rebate disclosure. Paid card: "Your own broker", "$50 one-time" (price from admin settings), "Card or USDT", and "Hedging accounts only". The stepper then shows the steps for the chosen path:

- Free path: Open PU Prime account, Submit MT5 account, Verification, Install EA, Pair terminal.
- Paid path: Compatibility check, Submit MT5 account, Payment, Install EA, Pair terminal.

Users can switch path until they submit an account. **Compatibility check step:** download button for the checker script, 3-step illustrated guide, check-code input, and a result card (Compatible, Warning, Not supported) listing each check with a tick or cross. **Payment step:** a summary card (product, MT5 login, price) and tabs Card and USDT. Card tab: "Pay $50 with card" button, Stripe badge, refund policy link. USDT tab: amount, network badge, address with copy button and QR, "Send exactly 50 USDT on TRC20" warning, transaction hash input with format validation, "I've sent it". States: pending ("Checking the blockchain, usually under 5 minutes"), confirmed (success, receipt link), needs review ("We're checking your payment by hand, usually within 24 hours"), rejected (reason and "Contact support"), Stripe cancelled (back to the tabs). Mobile: tabs full width, QR hidden behind "Show QR" since the user is usually paying from the same phone.

**Plan choice (both access paths).** After access is granted (referral verified or payment confirmed), onboarding asks "How do you want to run MetalBasket?" with two cards. **Self-install:** "Run it on your own PC or VPS. You keep your password. Free." leading to the Setup guide. **Hosted:** "We run it 24/7 on our servers near the broker. You give us your MT5 password." with "$50 a month" (price from admin settings), billed by card subscription or monthly USDT invoice, and leading to the Hosted connect steps below. Users can switch plan later from Account detail > Device.

**Hosted connect steps** (replace Setup guide steps 3 to 13 for hosted users):

1. **Understand what you're sharing:** plain explanation that the master password lets our servers trade on the account, what we do to protect it, and how to disconnect; required checkbox "I authorise MetalBasket to run my MT5 account on its servers" (stored as `ConsentRecord` kind `HOSTED_AUTHORISATION`). Illustration `hosted-01-how-it-works`.
2. **Enter your MT5 details:** login, server (searchable list), master password (show/hide toggle, never pre-filled, never shown again after submit), "Where do I find this?" helper with illustration `hosted-02-broker-email`; preset picker; step-up 2FA. Warning: "Never enter your broker portal or email password here."
3. **Starting your bot:** live status timeline Queued, Starting terminal, Logging in, EA running, Connected, with times; typically under 2 minutes. Failure states with fixes: wrong password or server ("Re-enter details"), account is netting ("Not supported"), Algo Trading disabled by broker ("Contact your broker"). Illustration `hosted-03-starting`.
4. **You're live on demo:** success card with equity and a link to the dashboard; tip to watch from the MT5 phone app with the investor (read-only) password. Illustration `hosted-04-phone-watch`.

Mobile: same four steps, one per screen; the password field uses `autocomplete="off"` and the page blocks screenshots of the field where the browser allows. Extra assets to produce: `hosted-01-how-it-works`, `hosted-02-broker-email`, `hosted-03-starting`, `hosted-04-phone-watch`.

**Account detail additions for hosted accounts:** Device tab shows Plan (Hosted), host region, instance status (Running, Starting, Degraded, Stopped), uptime, ping to broker, last restart and reason, "Update MT5 password", "Switch to self-install", and "Disconnect and delete my credentials" (destructive dialog with the wait-until-flat or close-now choice and step-up).

**Hosting billing panel** (in the Device tab for hosted accounts, and a Billing section in Profile and security): plan and price ("Hosted, $50 a month"), status badge (Active, Payment due, Grace until 17 Dec, Suspended, Cancelled), next billing date, payment method (card last 4 or USDT), buttons "Manage card" (Stripe portal), "Pay invoice" (USDT invoice with wallet, QR and tx-hash field), "Cancel hosting", and an invoice history table with receipts. Grace and suspended states also show as a red banner on every page. Mobile: stacked card, invoice history as a list.

**Admin additions:** the Payments screen gains a Subscriptions tab (account, method, status, period end, grace end, MRR) with filters for Past due, Grace and Suspended, and actions Extend grace (reason, audited) and Cancel. The Admin overview adds monthly recurring hosting revenue and count of accounts in grace.

### User app

Shell: left sidebar (Overview, Accounts, Positions, History, Performance, Notifications, Support, Setup, Settings), top bar with account switcher (login, demo/live badge, link health dot), notification bell with unread count, user menu. Global banners sit under the top bar: fleet pause, license expiring, offline account, announcements.

**Overview** (`/app`)

- **Purpose:** answer "Is my bot running, is it safe, how is today going?" in five seconds.
- **Layout:**
  1. Status strip: account switcher, `LinkHealth`, overall `StateBadge`, and the primary controls (Pause all / Resume all, and Stop when allowed).
  2. Four `StatCard`s: Equity, Today's P&L (bot), Open basket P&L, Margin level.
  3. Risk panel: three `RiskMeter`s: Daily loss used vs limit, Drawdown vs halt level, Combined gold+silver risk vs cap.
  4. Two metal cards side by side (Gold, Silver): state badge with reason ("Standing aside: US CPI at 15:30"), direction, positions count and lots, basket P&L vs target and stop as a bar, cycles today vs max, spread, per-metal Pause toggle.
  5. Equity chart (24h, 7d, 30d tabs) and Daily P&L bars (30 days).
  6. Recent baskets (last 5) with a "View all" link.
- **States:** no paired device: EmptyState "Connect your terminal" linking to onboarding step 5. Offline over 5 min: cards greyed, warning banner with last seen time and troubleshooting link. Paused: amber banner "New entries paused. Open positions keep their stops." Halted or Recovery: red banner with reason and "Reset on your MT5 chart" instructions (reset is local only). Kill switch: red banner from admin.
- **Live updates:** SSE stream; numbers flash on change; if the stream drops, fall back to polling every 10 s and show "Reconnecting".
- **Mobile:** status strip pinned at top; stat cards in a 2x2 grid; risk meters stacked; metal cards become swipeable tabs (Gold | Silver); charts full width with tabs; controls in a sticky bottom sheet button "Controls".

**Account detail** (`/app/accounts/[id]`) with tabs Live, History, Settings, Device

- **Purpose:** everything about one MT5 account.
- **Header:** login, server, demo/live badge, referral status badge, link health, EA version, "Go live" button when eligible.
- **Live tab:** the Overview modules for this account plus a full open positions table.
- **History tab:** embedded Basket history filtered to this account.
- **Settings tab:** Risk settings (below).
- **Device tab:** paired device info (EA and link versions, terminal build, last IP country, paired at), "Generate new pairing code" (revokes old device after confirm), "Unpair".
- **Mobile:** tabs become a horizontally scrollable segmented control.

**Positions** (`/app/positions`)

- **Purpose:** live open positions across all accounts.
- **Layout:** filters (account, metal); `DataTable` columns: Metal, Symbol, Direction, Volume, Open price, Stop loss, Current P&L, Swap, Basket cycle ID, Opened (relative time). Group rows by basket with a basket subtotal row.
- **States:** empty: "No open positions. The bot opens a basket when it sees a fresh signal." plus the current block reason if any. Stale: greyed with last update time.
- **Mobile:** each basket is a card with its positions listed inside; P&L right aligned.
- **Rule:** read-only. No close buttons per position.

**Basket history** (`/app/history`)

- **Purpose:** review closed baskets and daily results.
- **Layout:** date range picker (Today, 7d, 30d, custom), filters (account, metal, exit reason, direction); summary row (baskets, wins, losses, net P&L, worst basket, average duration); table: Closed at, Metal, Direction, Positions, Max lots, Duration, Exit reason badge (Target, Stop, Age limit, Signal reversal, Daily lock, Guard, Manual, Remote stop), Net P&L, costs. Row expands to show each position and its fills. Export CSV.
- **States:** empty range: "No baskets closed in this period." Error: retry. Long ranges paginate with cursor and "Load more".
- **Mobile:** summary as horizontal scroll chips; rows become cards; expand opens a bottom sheet.

**Risk settings** (Settings tab)

- **Purpose:** let the user choose risk within admin bounds.
- **Layout:** three sections: Gold, Silver, Account and combined. Each metal section: enable toggle, profile select (Conservative, Balanced, Aggressive, Custom), and when Custom, sliders with numeric inputs for MaxPositions, MaxBasketRiskPct, BasketTargetPct, DailyLossLimitPct, DailyProfitTargetPct, CooldownSeconds, MaxCyclesPerDay, MaxTotalLots, each showing the admin min and max and a one-line explanation. Locked parameters show a lock icon with the admin's value and cannot be edited. A Signal block per metal holds MinSignalScore (at or above the admin minimum), Confidence sizing on or off, and Entry mode (bar close or intrabar) where the admin allows them. Account section: account daily loss, daily profit target, peak drawdown, combined risk cap, combined notional cap, max concurrent baskets, correlation mode. Sticky footer: "Review changes" shows a diff dialog then "Save".
- **States:** pending apply ("Saved as version 8. Applies when the gold basket is flat."); applied (green check with time); rejected by EA (error with EA reason); validation errors inline; offline EA warning that changes apply on reconnect.
- **Mobile:** sections as accordions; sliders full width; footer sticky.

**Go live** (`/app/accounts/[id]/go-live`)

- **Purpose:** a deliberate, slow gate before real money.
- **Layout:** eligibility checklist (demo days completed, live account verified, no open Recovery), demo summary with "Hypothetical" label, live risk disclosure (must scroll to the end), confirmation phrase field ("I understand I can lose money"), step-up 2FA, then a final screen with the local MT5 steps.
- **States:** not eligible: checklist with what is missing and the date eligibility is reached. Error on submit: retry.
- **Mobile:** same steps, full screen.

**Setup and downloads** (`/app/setup`): current EA version, changelog, download with checksum, the install guide from onboarding, preset files, troubleshooting accordion (WebRequest not allowed, Algo Trading off, netting account rejected, symbol suffix not found, pairing code expired). Update available banner when the paired EA version is older.

**Setup guide** (`/app/setup/guide`, also embedded as onboarding steps 4 and 5)

- **Purpose:** get a non-technical user from "I have an account" to "Connected" on their own, with a picture for every click.
- **Layout (desktop):** three columns. Left, a 260 px progress rail: the step list with a number, title, and state (done, current, to do, auto-verified), a progress bar ("6 of 13 done") and an estimated time left. Centre, the current step: title, one sentence on why it matters, numbered instructions (max 5 per step), the step's illustration (16:10, click to zoom in a lightbox), copy buttons for anything typed (API URL, pairing code, preset name), and a "Done, next step" button. Right, a 280 px help column: "Something different on your screen?" with the step's troubleshooting items, and a "Contact support" button that opens a ticket pre-filled with the step name.
- **Path variants:** a toggle at the top, "Where will MetalBasket run?": My Windows PC, A Windows VPS, MT5's built-in VPS (MetaQuotes hosting). Steps and pictures change with the choice. Mac users see a note recommending a VPS. The broker step changes with the access path (PU Prime referral or own broker).
- **Auto-verification:** steps the platform can see are ticked automatically from the first heartbeat: WebRequest allowed (pairing succeeded), Algo Trading on (`TERMINAL_TRADE_ALLOWED` and `MQL_TRADE_ALLOWED` in telemetry), MetalBasket attached, gold and silver symbols found, preset loaded. A step that the platform shows as failing turns red with the fix, even if the user ticked it. The heartbeat adds `terminalTradeAllowed`, `mqlTradeAllowed` and resolved symbol names for this.
- **Progress** is saved per user and trading account (`SetupProgress`: userId, tradingAccountId, stepKey, completedAt, method manual or auto), so they can leave and come back to the same step.
- **States:** loading (skeleton of rail and step), illustration missing (a neutral frame with the asset ID and alt text, so the page still works; flagged in the admin overview as a launch blocker), offline API (steps still readable; verification shows "Can't check right now").
- **Mobile:** one step per screen with swipe and Back / Next buttons, progress as "Step 6 of 13" with a thin bar, illustrations full width with pinch zoom, troubleshooting in an expandable section under the step. A banner at the top: "Most steps are done on your computer. Email me this guide" sends a link that opens on the same step.

**Setup steps** (each has an illustration slot; IDs refer to the asset list below):

| # | Step | What the user does | Illustration | Auto-verified |
| --- | --- | --- | --- | --- |
| 1 | Before you start | Checklist: Windows PC or VPS that stays on, MT5 login and password from the broker's email, 15 minutes | `setup-01-checklist` | No |
| 2 | Open your trading account | Free path: open PU Prime through our link (shown again). Own broker: confirm your account passed the compatibility check | `setup-02-broker-signup` | Yes (verified or paid status) |
| 3 | Choose where it runs | Pick PC or VPS; explains that the phone app can watch but cannot run the EA, and that the computer must stay on | `setup-03-pc-vs-vps` | No |
| 4 | Install MT5 | Download MT5 for Windows from the broker's site, run the installer; VPS users connect by Remote Desktop first | `setup-04-install-mt5`, `setup-04b-rdp` | No |
| 5 | Log in to your account | File > Login to Trade Account, enter login, password, choose the server; start with the demo account | `setup-05-login` | Yes (on first heartbeat) |
| 6 | Show gold and silver | Market Watch > right-click > Symbols, search XAU and XAG, Show; note the exact names | `setup-06-symbols` | Yes |
| 7 | Allow the EA to connect | Tools > Options > Expert Advisors: tick Allow algorithmic trading and Allow WebRequest for listed URL, add the API URL (copy button) | `setup-07-options` | Yes (pairing) |
| 8 | Install the EA files | Download the zip; File > Open Data Folder > MQL5; copy the Experts and Include folders from the zip in; right-click Navigator > Refresh | `setup-08a-data-folder`, `setup-08b-copy`, `setup-08c-navigator` | Yes (EA version) |
| 9 | Attach MetalBasket to the gold chart | Open an XAUUSD chart (M5), drag MetalBasket onto it; Common tab: allow Algo Trading; Inputs tab: Load the preset (`both_conservative.set` recommended on demo) | `setup-09a-drag`, `setup-09b-common`, `setup-09c-load-preset` | Yes (preset name) |
| 10 | Attach MetalLink to the silver chart and pair | Open an XAGUSD chart, drag MetalLink onto it, paste the pairing code (generated here, 15 min) into DeviceToken | `setup-10a-metallink`, `setup-10b-pairing-code` | Yes (pairing) |
| 11 | Turn on Algo Trading | Click the Algo Trading button in the toolbar so it turns green; check the EA icon in each chart's top-right corner is active | `setup-11-algo-button` | Yes |
| 12 | Check you're connected | This page turns green: "Connected: login, demo, equity"; the chart dashboard shows Link OK | `setup-12-connected` | Yes |
| 13 | Keep it running | Don't close MT5; turn off sleep on a PC; on a VPS, close Remote Desktop with the X, don't log off | `setup-13-keep-running` | Yes (offline alerts) |

Note for users: MetalBasket on the gold chart trades both gold and silver. MetalLink sits on the silver chart only to keep it separate from the trading EA; any second chart works.

**Troubleshooting entries** (shown on the matching step and in the FAQ): WebRequest error 4014 or "URL not allowed" (step 7); EA shows a sad face or is not active (steps 9 and 11); "Netting account not supported" (step 2); "Symbol not found" (step 6, set the symbol input); pairing code expired (step 10); not connected after 5 minutes (firewall, wrong account, MT5 not logged in); EA disappears after restart (step 8, files in the wrong folder); AutoTrading disabled by server (broker setting, contact the broker).

**Illustration assets to produce** (stored in `apps/web/public/setup/`, WebP, 1600 × 1000 at 2×, light and dark variants where the MT5 UI is not shown):

| Asset ID | Shows | Type |
| --- | --- | --- |
| `setup-01-checklist` | PC or VPS, login email, clock icon | Spot illustration |
| `setup-02-broker-signup` | Referral sign-up page with the link highlighted (free path) and a "Compatible" check result (paid path) | Annotated screenshot, two variants |
| `setup-03-pc-vs-vps` | PC at home vs server in the cloud vs phone (watch only) | Spot illustration |
| `setup-04-install-mt5` | MT5 installer window with Next highlighted | Annotated screenshot |
| `setup-04b-rdp` | Windows Remote Desktop connection window | Annotated screenshot |
| `setup-05-login` | MT5 Login to Trade Account dialog, fields numbered 1 to 3 | Annotated screenshot |
| `setup-06-symbols` | Market Watch Symbols dialog with XAUUSD and XAGUSD highlighted | Annotated screenshot |
| `setup-07-options` | Tools > Options > Expert Advisors with both ticks and the URL field highlighted | Annotated screenshot |
| `setup-08a-data-folder` | File menu with Open Data Folder highlighted | Annotated screenshot |
| `setup-08b-copy` | Windows Explorer: zip folders dragged into MQL5 | Annotated screenshot |
| `setup-08c-navigator` | Navigator showing MetalBasket and MetalLink under Expert Advisors | Annotated screenshot |
| `setup-09a-drag` | Dragging MetalBasket onto an XAUUSD M5 chart | Annotated screenshot or 5 s looping video (MP4, under 1 MB) |
| `setup-09b-common` | EA properties, Common tab, Allow Algo Trading ticked | Annotated screenshot |
| `setup-09c-load-preset` | Inputs tab with the Load button and preset file picker | Annotated screenshot |
| `setup-10a-metallink` | MetalLink on an XAGUSD chart | Annotated screenshot |
| `setup-10b-pairing-code` | DeviceToken input with a code pasted, next to the web page's code | Composite |
| `setup-11-algo-button` | Toolbar Algo Trading button off vs on, and the chart corner icon active | Annotated screenshot, before and after |
| `setup-12-connected` | Web page "Connected" state beside the chart dashboard showing Link OK | Composite |
| `setup-13-keep-running` | Power settings "never sleep" and the RDP close button | Annotated screenshot |

Asset rules: take screenshots from a demo account with the login, name and balance blurred; annotation style is numbered gold circles matching the instruction numbers and a 2 px gold outline around the target, with no arrows across text; every asset has alt text in `content/setup/steps.ts`; screenshots are re-checked when MT5's interface changes. Until real assets exist, the missing-illustration frame shows and the admin overview lists missing assets.

**Notifications** (`/app/notifications`): list grouped by day; filter All, Unread, Critical; each item has icon by severity, title, body, time, link; "Mark all read". Preferences section with a toggle table (type x In-app, Email). Empty: "You're all caught up." Mobile: full width list, swipe to mark read.

Notification types: Account offline, Back online, Basket closed (off by default), Daily loss lock, Daily profit lock, Drawdown halt, Recovery entered, Settings applied or rejected, Command applied or rejected, License expiring, Verification approved or rejected, Fleet pause, New EA version, Ticket reply, Announcement.

**Support list** (`/app/support`): search over FAQ articles at top; "New ticket" button; table of tickets (subject, status badge, last update). New ticket dialog: category (Setup, Verification, EA behaviour, Account, Other), account select, subject, message, attachments (images, PDF), checkbox "Attach diagnostics" (on by default), password warning. Empty: "No tickets yet" plus FAQ link.

**Ticket thread** (`/app/support/[id]`): chat-style thread, newest at bottom, composer with attachments, status and "Mark resolved". Mobile: full screen with sticky composer.

**Profile and security** (`/app/settings`): name, email (change with verification), country (read-only after onboarding), 2FA setup (QR, verify, recovery codes download), active sessions with "Sign out", consent history (document, version, date), purchases and receipts (paid path: date, MT5 login, method, amount, status, receipt PDF), "Download my data", "Delete my account" (blocked while an account is live and paired; otherwise type-to-confirm).

### Performance analytics

Users and admins get a full statistics view built from closed baskets and daily equity. All figures are of past results on that account and carry the label "Past results do not guarantee future results". Metrics are pure functions in `packages/shared/metrics.ts` with unit tests on fixed fixtures, so the user page, admin page and exports agree.

**Metric definitions** (per basket unless noted; returns are time-weighted so deposits and withdrawals, reported by the EA as balance deals, do not count as profit):

| Metric | Definition |
| --- | --- |
| Net P&L | Sum of basket net P&L after commission, swap and fees |
| Return % | Time-weighted: product of (1 + daily return) − 1, where daily return = (end equity − start equity − net deposits) / start equity |
| Win rate | Baskets with net P&L > 0 divided by all closed baskets |
| Profit factor | Gross profit of winning baskets divided by absolute gross loss of losing baskets (shown as "—" with no losses) |
| Expectancy | Net P&L divided by number of baskets, in currency and in R (multiples of the basket's initial risk budget) |
| Average win / average loss / payoff ratio | Mean P&L of winners, mean of losers, ratio of the two |
| Max drawdown | Largest peak-to-trough fall of daily equity, in % and currency, with dates |
| Current drawdown | Today's equity versus its high-water mark |
| Recovery factor | Net P&L divided by max drawdown in currency |
| Sharpe (daily, annualised) | Mean daily return / standard deviation × √252; hidden until 30 days of data |
| Best and worst basket | Highest and lowest net P&L, linking to the basket |
| Max consecutive wins and losses | Longest runs of winning and losing baskets |
| Average basket duration | Mean time from first fill to confirmed flat |
| Baskets per day | Closed baskets divided by trading days in range |
| Exposure time | Share of market-open time with at least one open position |
| Exit reason mix | Count and P&L by Target, Stop, Age limit, Reversal, Guard, Manual, Remote stop |
| Score calibration | Win rate, expectancy in R and count per signal-score bucket (65–69, 70–74, …) |
| Execution quality | Average slippage in points, entry latency p50 and p95, rejected and requoted orders |

**Performance** (`/app/performance`)

- **Purpose:** let users judge how the bot is doing on their account, honestly, including the bad parts.
- **Layout:**
  1. Filters: account, metal (All, Gold, Silver), range (7d, 30d, 90d, YTD, All, custom).
  2. KPI grid of 8 `StatCard`s: Net P&L, Return %, Win rate, Profit factor, Expectancy (R), Max drawdown, Baskets, Average duration.
  3. Equity curve with an underwater drawdown chart directly below it on the same time axis.
  4. Calendar returns: a monthly table (rows years, columns months, cells return %) and a weekly bar chart about zero.
  5. Per-metal comparison table: Gold vs Silver vs Combined across all KPIs, plus long vs short.
  6. Session heatmap: hour of day (broker time, with a toggle for Dubai time) by weekday, colour = net P&L in R, cell label = basket count; cells under 5 baskets are hatched as "too few".
  7. Distribution: histogram of basket P&L in R.
  8. Streaks and extremes: best basket, worst basket, max consecutive wins, max consecutive losses, current streak.
  9. Exit reason mix (bar chart) and signal score calibration (win rate and expectancy by score bucket).
  10. Execution quality: slippage, entry latency p50 and p95, rejected orders.
  11. Export CSV and PDF.
- **States:** fewer than 20 closed baskets: show everything with a banner "Small sample: 12 baskets. These numbers can change a lot." No data: EmptyState linking to the overview. Loading: skeleton per card and chart. Error: per-module retry.
- **Mobile:** KPI grid 2 columns; charts full width with horizontal scroll for the monthly table; heatmap collapses to a "best and worst hours" list with a "View heatmap" full-screen option.
- **Overview additions:** the Overview screen shows a compact row of 4 KPIs for the last 30 days (Return %, Win rate, Profit factor, Max drawdown) linking here.

**Fleet performance** (`/admin/performance`) (Admin only)

- **Purpose:** see how the strategy behaves across all users, calibrate the signal score and presets, and catch problems.
- **Layout:** filters (range, metal, demo or live, preset, EA version, server); fleet KPIs (active accounts, total baskets, median and 10th/90th percentile 30-day return, share of accounts profitable over 30 days, median max drawdown, guard trips per 100 accounts); distribution chart of account returns (never just an average, so losing accounts are visible); score calibration across the fleet with confidence intervals; comparison by preset and by EA version; execution quality by broker server; table of the 20 worst accounts by drawdown linking to account detail.
- **Rules:** fleet statistics are internal. They must not be used in marketing without legal approval, and never as "average user profit".
- **Mobile:** KPIs and the worst-accounts list only, with a note that charts need a larger screen.

### Admin

Shell: same as the user app with an "Admin" badge and sidebar: Overview, Verifications (with pending count), Payments (with review count), Servers, IB imports, Users, Fleet, Performance, Support (with open count), Announcements, Referral, Settings, Audit log. Admin routes require role `ADMIN` (or `SUPPORT` where noted) and 2FA. A persistent red top bar shows while the kill switch is active.

**Admin overview** (`/admin`)

- **Purpose:** the health of the whole business at a glance, and the kill switch.
- **Layout:** KPI row (Users, Verified, Pending verification, Paired terminals, Online now, Live accounts, Accounts in Halted or Recovery); Kill switch card (status, last changed by and when, big "Pause all bots" destructive button, or "Release" when active, with step-up); Fleet health card: a stacked bar of Online / Stale / Offline counts; Alerts list (accounts halted, recovery, repeated errors, old EA versions); Funnel numbers for signup, referral clicked, MT5 submitted, verified, paired, live (as a funnel chart); Recent audit events (10).
- **States:** loading skeletons per card; error per card with retry, so one failed query does not blank the page.
- **Mobile:** KPIs 2 per row; kill switch card first; other cards stacked.

**Verification queue** (`/admin/verifications`) (Admin and Support can view; Admin decides)

- **Purpose:** confirm each submitted MT5 account is under the IB.
- **Layout:** tabs Pending, Approved, Rejected, Flagged (disappeared from latest IB list). Table: submitted at, user email, country, MT5 login, server, type, auto-match badge (Matched in import of 10 Dec / Not found), actions. Row click opens a side panel: user details, referral link click time, consents, match details, notes, Approve and Reject (reason required, template reasons).
- **States:** empty Pending: "Nothing waiting. Last IB import: 10 Dec 09:12" with "Upload new list". Stale import (older than 3 days) shows a warning.
- **Bulk:** select matched rows and "Approve selected" with confirm.
- **Mobile:** cards with the badge and two buttons; side panel becomes full screen.

**Payments** (`/admin/payments`) (Admin; Support can view)

- **Purpose:** confirm and track paid access.
- **Layout:** tabs Needs review, Pending, Confirmed, Rejected, Refunded. KPIs above: payments this month, revenue by method, items needing review. Table: date, user, MT5 login and server, method (Card, USDT), amount, status badge, reference (Stripe payment ID or tx hash, truncated with copy). Row opens a side panel: user and account, Stripe details or on-chain details (network, from address, to address, token contract, amount, confirmations, block time, explorer link), auto-verify result and reason, notes, actions Approve, Reject (reason), Mark awaiting top-up, Refund (Stripe only, step-up). Export CSV.
- **States:** empty Needs review: "Nothing to review." Error: retry. A warning banner if the Stripe webhook has not been received for 24 hours while payments are pending.
- **Mobile:** card list of Needs review items with approve and reject buttons; detail full screen.

**Payment settings** (a tab in `/admin/settings`, Admin only, step-up for every save): paid access on or off, price (USD, one-time), Stripe mode (Checkout with a price ID, recommended, or a fixed Payment Link URL), USDT network (TRC20 or ERC20), wallet address, required confirmations, auto-verify on or off, refund policy text. Changing the wallet address needs step-up, is audited, emails every admin, and shows the new address back with a "verify the first and last 6 characters" confirm step, because a swapped address is the most likely attack on this flow.

**IB client imports** (`/admin/ib-imports`): upload zone (CSV), column mapping step (choose which column is MT5 login, server, open date), preview first 20 rows, import; history table (date, by, rows, matched pending accounts). Errors list per bad row. Mobile: view history only; upload is desktop only with a note.

**Users** (`/admin/users`): search (email, name, MT5 login), filters (status, country, verified, live, online); table: user, country, status, accounts count, referral status, link health of worst account, joined, last seen. Row actions: view, suspend (reason, confirm). Export CSV. Mobile: cards.

**User detail** (`/admin/users/[id]`): header with status and actions (suspend, change role for Admin only, resend verification email); tabs: Profile, Accounts (each with referral status, link health, state, "Open account"), Consents, Tickets, Audit (actions by and on this user). Suspend revokes devices, so EAs stop new entries when the lease expires.

**Fleet** (`/admin/fleet`)

- **Purpose:** monitor every paired terminal.
- **Layout:** filter bar (link health, guard state, metal state, demo/live, EA version, country); table with live updates: user, login, type, link health, last seen, EA version, gold state, silver state, today's P&L, drawdown %, combined risk %, last error. Sort by worst first by default (Halted, Recovery, Offline, Stale, then the rest). Top counts by state as clickable filter chips.
- **Row actions:** open account; pause this account (reason, logged; the user is notified); no close or trade actions exist.
- **Mobile:** chip counts plus a card list of problem accounts only, with a toggle for all.

Fleet table additions: a Plan column (Self-install, Hosted) and, for hosted rows, Host and Instance status; filter by plan and host.

**Servers** (`/admin/servers`) (Admin only)

- **Purpose:** run the hosted fleet: capacity, health and maintenance.
- **Layout:** KPI row (hosts, total capacity, instances running, usage %, degraded instances, average ping to broker); capacity warning banner above 75%; hosts table: name, region, status (Healthy, Unhealthy, Draining, Maintenance), instances / capacity bar, CPU %, RAM %, disk %, ping to broker, Windows and MT5 build, agent version, last heartbeat. Row opens Host detail.
- **Host detail** (`/admin/servers/[id]`): charts for CPU, RAM and ping over 24 h; instance list (user, login, status, uptime, restarts in 24 h, memory, last heartbeat) with actions Restart terminal (confirm, audited) and Move to another host (runs the drain flow); host actions: Drain (move all instances when flat), Mark maintenance, Return to service. There is no action that opens a terminal's trading UI or reveals credentials.
- **Jobs:** a tab listing orchestrator jobs (provision, restart, move, deprovision) with status and errors.
- **States:** no hosts: EmptyState "Add your first host" linking to the runbook. Agent offline: host row red with time since last contact.
- **Mobile:** KPI cards and a list of unhealthy hosts and degraded instances only.

**Admin account detail** (`/admin/accounts/[id]`): the user's Account detail view in read-only mode, plus applied settings version history, command history with results, recent raw events (JSON viewer), device info, "Revoke device" (step-up), and an internal notes box.

**Referral settings** (`/admin/referral`) (Admin only)

- **Purpose:** set and change the PU Prime referral link and the onboarding instructions.
- **Layout:** form: broker name, referral URL (validated https, domain allowlist to PU Prime domains), IB code, disclosure text, instructions (markdown editor with preview), "Active". Live preview of onboarding step 1 on the right. Save requires step-up and writes an audit entry with before and after.
- **States:** unsaved changes guard; validation errors inline; history list of previous versions.
- **Mobile:** form only, preview below.

**Risk bounds and app settings** (`/admin/settings`) (Admin only): tabs Risk bounds (table of each parameter with min, default, max and a Locked toggle for gold, silver and account, including signal settings: minimum MinSignalScore, whether users may change Confidence sizing and Entry mode; per-account overrides from the account detail page with a required reason; values can never exceed EA hard limits, which are shown read-only), Presets (view the three profiles per metal), App settings (min demo days before live, max accounts per user, lease hours, blocked countries multi-select, referral gate toggle, maintenance mode). All saves need step-up and are audited. Changing bounds shows how many users' current settings fall outside and will be clamped.

**Audit log** (`/admin/audit`): filters (actor, action, target type, date range); table: time, actor, role, action, target, IP; row expands to show before and after JSON diff. Read-only, export CSV. Mobile: list of cards.

**Support inbox** (`/admin/support`) (Admin and Support): queue with tabs Open, Waiting on user, Resolved; columns: subject, user, category, priority, assignee, age. Thread view with user context panel (accounts, link health, last error, diagnostics) and internal notes toggle; canned replies; assign; change status. Mobile: list then full-screen thread.

**Announcements** (`/admin/announcements`): list and editor (title, body, severity, audience, start and end); preview as banner and notification; publish sends in-app notifications and optionally email.

### System screens

- **404:** "Page not found" with links to dashboard or home.
- **500:** "Something went wrong" with error reference ID and support link.
- **Maintenance:** shown when `maintenance mode` is on for the web app only; states clearly that EAs keep trading and protecting positions on their own.

## Build order for Cursor sessions

Build in 18 sessions, each small enough to finish, test and commit in one sitting. Start each session with: "Read SPEC.md, sections X and Y. Implement Session N only. Finish with files changed, commands run with output, tests and results, known gaps." Do not start a session until the previous one's checks pass.

| # | Session | Scope | Done when |
| --- | --- | --- | --- |
| 1 | Repo skeleton | Monorepo, TypeScript strict, ESLint, Prettier, Turborepo, `.cursor/rules`, `.env.example`, CI (lint, typecheck, test) | `pnpm build` and CI green on an empty app |
| 2 | Database | Prisma schema for every table, migrations, seed (1 admin, 3 users in different journey states, demo telemetry) | `prisma migrate dev` and seed run clean |
| 3 | Design system | Tokens, Tailwind theme, `packages/ui` components, app shell, a `/dev/components` gallery page | Every component renders in dark and light, with loading, empty and error examples |
| 4 | Auth | Auth.js magic link + Google, roles, TOTP for admins, step-up helper, middleware guards | Tests for role guards and step-up expiry pass |
| 5 | Public site | Landing, FAQ, legal pages from versioned markdown, SEO | Lighthouse 90+ on performance and accessibility on mobile |
| 6 | Onboarding and referral gate | Sign-up consents, onboarding stepper steps 1 to 3, referral config read, account submission, Setup guide screen with step content in content/setup/steps.ts, illustration slots, progress saving and troubleshooting | A seeded user can reach "Waiting for verification" |
| 7 | Admin verification | Verification queue, IB CSV import with mapping, approve/reject, emails, audit; paid path: checker script, Stripe Checkout and webhook, USDT submit and auto-verify job, admin Payments queue and Payment settings | Import fixture CSV auto-matches and approval unlocks step 4; Stripe test-mode payment and a testnet or fixture USDT transaction each unlock an account exactly once |
| 8 | Ingest service | Fastify app, pairing, HMAC auth, heartbeat, events, zod schemas, Redis presence, rate limits, control envelope signing | Contract tests with recorded fixtures; replay and bad-signature tests fail as expected |
| 9 | MetalLink EA | MQL5 companion: pairing, signed heartbeat, events shipping, inbox writing, backoff | Talks to local ingest on a demo terminal; evidence pasted |
| 10 | MetalBasket core | Port v1 modules to multi-symbol `MetalContext`, symbol resolver, per-metal state machines, presets | Compiles with zero warnings; unit tests for both symbols pass |
| 11 | Account guard and exposure cap | `AccountGuard.mqh`, `ExposureCap.mqh`, scalping cycle, weekend and rollover rules | Unit tests for every rule in the EA section pass, including signal score, confidence sizing never exceeding the budget, and entry latency logging |
| 12 | Remote config, license, telemetry files | HMAC verify, version and bounds checks, lease, `state.json` and `events.jsonl`, chart dashboard v2 | Bad signature, replay and out-of-bound tests pass; backend-down test documented |
| 13 | User dashboard | Overview, account detail, positions, SSE live updates | Seeded telemetry renders; stale and offline states verified |
| 14 | History, settings, controls | Basket history, metrics library and Performance page, risk settings with four-layer bounds and locks, pause/resume/stop commands, go-live gate | End-to-end: change setting, EA applies version, UI shows applied |
| 15 | Admin console | Overview, kill switch, users, fleet, account detail, referral settings, risk bounds with per-account overrides and locks, app settings, audit log, Fleet performance with score calibration | Kill switch pauses a demo EA within one heartbeat; audit rows present |
| 16 | Notifications and support | Notification service, preferences, emails, tickets, support inbox, announcements, offline detector job | Offline alert fires once per 6 h; ticket round trip works |
| 17 | Hardening | Security headers, rate limits, encryption at rest, backups, Sentry, load test ingest at 1,000 terminals x 1 heartbeat per 10 s | Load test p95 under 200 ms; security checklist ticked |
| 18 | Demo forward test and launch prep | 14+ days on several PU Prime demo accounts, both metals, news days included; runbooks; legal review inputs | Evidence report in `docs/FORWARD_TEST.md`; launch gate checklist status reported |

**Hosted plan sessions** (after session 18, only once self-install works end to end):

| # | Session | Scope | Done when |
| --- | --- | --- | --- |
| 19 | Credentials and orchestrator | `HostedCredential` with KMS envelope encryption, orchestrator service, jobs, agent API with mutual TLS | Encrypt/decrypt permission tests pass; jobs round-trip with a fake agent |
| 20 | Host agent and golden image | Windows service, golden template, ephemeral ini, launch into the terminal session, watchdog, metrics; Packer image | A demo account provisions, restarts and deprovisions on a real Windows host |
| 21 | Hosted UX and admin | Plan choice, hosted connect steps, Device tab additions, disconnect flow, Servers and Host detail screens, hosting billing (Stripe subscription, USDT monthly invoices, grace and safe stop, Subscriptions tab) | Full hosted journey on staging with a demo account |
| 22 | Hosted hardening | Load test per host, host-loss drill, bastion and recording, credential leak scan, pen test | All hosted definition-of-done items ticked |

Sessions 9 to 12 (EA) can run in parallel with 13 to 16 (web) once session 8's schemas are fixed, because both sides build against `packages/shared` and recorded fixtures.

## Definition of done

The product is done when every item below has evidence attached (command output, screenshot, test report or log), not when the code merely exists. Anything unverified is listed as a known gap, never claimed.

**EA (MetalBasket and MetalLink)**

- [ ] Zero compiler errors and warnings on real MetaEditor, or compilation explicitly marked unverified with the exact commands.
- [ ] All v1 and v2 unit tests pass with recorded output.
- [ ] Demo sequence shown on PU Prime demo for each metal: signal, multiple tickets, basket exit at target, confirmed flat, cooldown, fresh signal, next cycle.
- [ ] Shown on demo: news blackout, session closed, weekend flat, account daily loss closing both baskets, drawdown halt, combined cap reducing and skipping volume, `MaxConcurrentBaskets=1`.
- [ ] Every position has a broker-side stop; a rejected-stop simulation closes the position and halts.
- [ ] Backend down for 24 hours: trading behaviour unchanged, events queued and delivered in order afterwards.
- [ ] Lease expiry blocks entries and keeps exits; bad signature, replay and out-of-bounds settings rejected.
- [ ] No code path opens or modifies a trade from network input (reviewed and stated in `docs/RISK.md`).

**Platform**

- [ ] Every screen in the Screens section exists with loading, empty, error and stale states and works at 375 px and 1440 px widths.
- [ ] Full journey on staging: sign up, referral, submit login, admin verifies via CSV import, download, pair, live dashboard updates within 10 s.
- [ ] Pause, resume, risk settings change and kill switch each round-trip to a demo EA and show the EA's acknowledgement.
- [ ] Role tests: a user cannot read another user's data; support cannot change referral, bounds or kill switch.
- [ ] Every admin mutation creates an audit row (automated test).
- [ ] No MT5 password field exists anywhere; secrets encrypted at rest; security headers verified.
- [ ] Ingest load test at 1,000 simulated terminals with p95 under 200 ms.
- [ ] Accessibility: keyboard navigation and screen reader labels on all forms and controls; axe checks pass on key pages.

**Signal quality, sizing and analytics**

- [ ] Signal score components unit-tested with fixed bar fixtures for both metals; every candidate logged as `SIGNAL_SCORED`.
- [ ] Tests prove confidence sizing never exceeds `MaxBasketRiskPct`, `MaxTotalLots` or the combined cap, and never increases after a loss.
- [ ] Entry latency p95 under 1,000 ms measured on a demo VPS, with evidence.
- [ ] `INTRABAR` mode demo-tested separately from `BAR_CLOSE`, results compared in the forward-test report.
- [ ] Metrics library unit-tested against a hand-calculated fixture (win rate, profit factor, expectancy, drawdown, time-weighted return with a deposit).
- [ ] Performance and Fleet performance pages show the small-sample banner and past-results label.
- [ ] Admin bound changes clamp out-of-bound user settings, issue new versions and notify users (automated test).

**Paid access**

- [ ] Both access paths work end to end on staging: referral (admin verifies) and paid (Stripe test mode, and USDT via fixture or testnet).
- [ ] A refund or dispute revokes the license and the EA stops new entries at lease expiry.
- [ ] Replayed Stripe events and reused tx hashes do not unlock a second account (automated tests).
- [ ] The checker blocks payment for a netting account; the EA rejects netting at init.
- [ ] Symbol resolution tested on at least three brokers' demo symbol lists (for example `XAUUSD`, `GOLD`, `XAUUSDm`).

**Setup guide**

- [ ] A first-time tester with no MT5 experience reaches "Connected" on demo using only the guide, on both a Windows PC and a VPS; time and stuck points recorded.
- [ ] All 19 illustration assets present with alt text; none showing the missing-asset frame.
- [ ] Auto-verified steps tick from real telemetry, and a deliberately broken setting (Algo Trading off, URL not allowed) shows the right fix.

**Hosted plan**

- [ ] Provisioning from submit to Connected under 3 minutes on a demo account, measured.
- [ ] Load test confirms real terminals per host at peak volatility; `capacity` set from the result.
- [ ] Watchdog restarts a killed terminal, a frozen terminal and a disconnected terminal; three failures mark it Degraded and alert.
- [ ] Host loss drill: instances re-provisioned on another host, broker stops intact, no duplicate baskets after restart.
- [ ] Credential tests: plain password never in DB, logs, Sentry, backups or API responses (automated scan); web app identity cannot decrypt; disconnect destroys the data key.
- [ ] Penetration test of the hosted fleet and credential flow before the hosted plan is switched on.
- [ ] Written legal sign-off on the hosted plan recorded in `docs/LEGAL_REVIEW.md`.

**Hosting billing**

- [ ] Stripe test clock run: subscription renews, a failed payment enters grace, reminders go out on day 0, 3 and 6, grace end suspends, payment reactivates.
- [ ] USDT monthly invoice cycle works end to end with fixture transactions, including an underpayment.
- [ ] Suspension never force-closes positions: entries pause, baskets close by their own rules, the terminal stops only when flat, broker stops stay in place.
- [ ] Credentials are crypto-shredded 30 days after a lapse, or right after a cancellation stop unless the user opted to keep them.

**Business and compliance**

- [ ] Risk disclosure, referral disclosure, terms and privacy published, versioned and recorded at consent.
- [ ] Written legal review completed and launch gate checklist ticked before any user goes live.
- [ ] Runbooks in `docs/OPERATIONS.md`: kill switch, ingest outage, bad EA release rollback, data breach response.
- [ ] README, install guide, configuration reference and test reports complete, with known limitations listed.
