import { existsSync } from "node:fs";
import { encryptString, hashPairingCode } from "@metalbasket/shared/crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "./index.js";

for (const envFile of ["../../../.env.local", "../../../.env", "../.env"]) {
  const url = new URL(envFile, import.meta.url);
  if (existsSync(url)) {
    process.loadEnvFile(url);
  }
}

function requireSeedSecret(name: "SEED_ADMIN_TOTP_SECRET" | "SEED_DEVICE_SECRET"): string {
  const value = process.env[name]?.trim() ?? "";
  if (!value) {
    throw new Error(`${name} must be set to seed local demo data`);
  }
  return value;
}

const disclosure =
  "We receive a rebate from PU Prime based on your trading volume. The bot does not trade more often to increase that rebate.";

async function upsertUser(input: {
  email: string;
  name: string;
  role: "USER" | "SUPPORT" | "ADMIN";
  status: "ONBOARDING" | "ACTIVE" | "SUSPENDED";
  country: string;
  totp?: boolean;
}) {
  const totpSecretEnc = input.totp ? encryptString(requireSeedSecret("SEED_ADMIN_TOTP_SECRET")) : null;
  return prisma.user.upsert({
    where: { email: input.email },
    update: {
      name: input.name,
      role: input.role,
      status: input.status,
      country: input.country,
      totpEnabled: Boolean(input.totp),
      totpSecretEnc,
      emailVerified: new Date(),
    },
    create: {
      email: input.email,
      name: input.name,
      role: input.role,
      status: input.status,
      country: input.country,
      totpEnabled: Boolean(input.totp),
      totpSecretEnc,
      emailVerified: new Date(),
    },
  });
}

async function recordConsents(userId: string) {
  const kinds = ["TERMS", "PRIVACY", "RISK", "REFERRAL_DISCLOSURE"] as const;
  for (const kind of kinds) {
    const existing = await prisma.consentRecord.findFirst({ where: { userId, kind, version: "2026-12-10" } });
    if (!existing) {
      await prisma.consentRecord.create({
        data: { userId, kind, version: "2026-12-10", ip: "127.0.0.1" },
      });
    }
  }
}

async function main() {
  const deviceSecret = requireSeedSecret("SEED_DEVICE_SECRET");
  const admin = await upsertUser({
    email: "admin@metalbasket.example",
    name: "Sample Admin",
    role: "ADMIN",
    status: "ACTIVE",
    country: "AE",
    totp: true,
  });
  const onboarding = await upsertUser({
    email: "onboarding@metalbasket.example",
    name: "Sample Onboarding",
    role: "USER",
    status: "ONBOARDING",
    country: "AE",
  });
  const pending = await upsertUser({
    email: "pending@metalbasket.example",
    name: "Sample Pending",
    role: "USER",
    status: "ONBOARDING",
    country: "AE",
  });
  const demo = await upsertUser({
    email: "demo@metalbasket.example",
    name: "Sample Demo",
    role: "USER",
    status: "ACTIVE",
    country: "AE",
  });

  for (const user of [admin, onboarding, pending, demo]) {
    await recordConsents(user.id);
  }

  await prisma.referralConfig.deleteMany({ where: { ibCode: { in: ["SAMPLE-IB", "xr5YhE1s"] } } });
  await prisma.referralConfig.create({
    data: {
      broker: "PU_PRIME",
      referralUrl: "https://puvip.co/la-partners/xr5YhE1s",
      ibCode: "xr5YhE1s",
      disclosureText: disclosure,
      instructionsMarkdown:
        "This is sample onboarding copy. Open a PU Prime account with the referral link, then come back and submit the MT5 login from the broker email. Use a demo account while you learn the bot.",
      active: true,
      updatedById: admin.id,
    },
  });

  const settings: Record<string, Prisma.InputJsonValue> = {
    MIN_DEMO_DAYS_BEFORE_LIVE: 14,
    MAX_ACCOUNTS_PER_USER: 3,
    BLOCKED_COUNTRIES: [],
    LEASE_HOURS: 72,
    REFERRAL_GATE_ENABLED: true,
    PAID_ACCESS_ENABLED: true,
    PAID_PRICE_USD: 50,
    STRIPE_PRICE_ID: "",
    STRIPE_PAYMENT_LINK: "https://buy.stripe.com/test_dummy_metalbasket",
    USDT_NETWORK: "TRC20",
    USDT_WALLET_ADDRESS: "TSampleWalletAddressNotReal0000001",
    USDT_WALLET_QR_URL: "",
    USDT_MIN_CONFIRMATIONS: 20,
    USDT_AUTO_VERIFY: false,
    HOSTED_PLAN_ENABLED: false,
    HOSTED_FEE_USD: 50,
    HOSTED_FEE_INTERVAL: "MONTHLY",
    HOSTED_MAX_INSTANCES: 0,
    HOSTING_GRACE_DAYS: 7,
    HOSTING_INVOICE_DAYS_BEFORE: 7,
    CREDENTIAL_RETENTION_DAYS_AFTER_LAPSE: 30,
    MAINTENANCE_MODE: false,
    LEGAL_VERSION: "2026-12-10",
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.appSetting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
  }

  await prisma.fleetControl.upsert({
    where: { id: "singleton" },
    update: { killSwitchActive: false, reason: null, setById: admin.id },
    create: { id: "singleton", killSwitchActive: false, setById: admin.id },
  });

  await prisma.riskBounds.deleteMany({ where: { scope: "GLOBAL", reason: "sample-seed" } });
  const bounds = [
    { param: "MaxBasketRiskPct", metal: "XAU" as const, min: "0.10", max: "0.50", defaultValue: "0.25" },
    { param: "MaxBasketRiskPct", metal: "XAG" as const, min: "0.10", max: "0.40", defaultValue: "0.20" },
    { param: "MaxPositions", metal: "XAU" as const, min: "1", max: "5", defaultValue: "2" },
    { param: "MaxPositions", metal: "XAG" as const, min: "1", max: "4", defaultValue: "2" },
    { param: "AccountDailyLossLimitPct", metal: null, min: "0.50", max: "3.00", defaultValue: "1.50" },
    { param: "AccountMaxPeakDrawdownPct", metal: null, min: "2.00", max: "8.00", defaultValue: "4.00" },
    { param: "MaxCombinedOpenRiskPct", metal: null, min: "0.20", max: "1.00", defaultValue: "0.40" },
    { param: "MinSignalScore", metal: "XAU" as const, min: "65", max: "90", defaultValue: "65" },
    { param: "MinSignalScore", metal: "XAG" as const, min: "70", max: "90", defaultValue: "70" },
  ];
  for (const bound of bounds) {
    await prisma.riskBounds.create({
      data: {
        scope: "GLOBAL",
        param: bound.param,
        metal: bound.metal,
        min: bound.min,
        max: bound.max,
        defaultValue: bound.defaultValue,
        locked: false,
        reason: "sample-seed",
        updatedById: admin.id,
      },
    });
  }

  const pendingAccount = await prisma.tradingAccount.upsert({
    where: {
      broker_mt5Server_mt5Login: {
        broker: "PU_PRIME",
        mt5Server: "PUPrime-Demo",
        mt5Login: "51000001",
      },
    },
    update: { userId: pending.id, referralStatus: "PENDING" },
    create: {
      userId: pending.id,
      broker: "PU_PRIME",
      brokerName: "PU Prime",
      mt5Login: "51000001",
      mt5Server: "PUPrime-Demo",
      accountType: "DEMO",
      currency: "USD",
      referralStatus: "PENDING",
      accessPath: "REFERRAL",
      marginMode: "UNKNOWN",
      plan: "SELF_INSTALL",
    },
  });

  const demoAccount = await prisma.tradingAccount.upsert({
    where: {
      broker_mt5Server_mt5Login: {
        broker: "PU_PRIME",
        mt5Server: "PUPrime-Demo",
        mt5Login: "51234567",
      },
    },
    update: {
      userId: demo.id,
      referralStatus: "VERIFIED",
      verifiedById: admin.id,
      verifiedAt: new Date(),
    },
    create: {
      userId: demo.id,
      broker: "PU_PRIME",
      brokerName: "PU Prime",
      mt5Login: "51234567",
      mt5Server: "PUPrime-Demo",
      accountType: "DEMO",
      currency: "USD",
      referralStatus: "VERIFIED",
      verifiedById: admin.id,
      verifiedAt: new Date(),
      accessPath: "REFERRAL",
      marginMode: "HEDGING",
      goldSymbol: "XAUUSD",
      silverSymbol: "XAGUSD",
      plan: "SELF_INSTALL",
    },
  });

  await prisma.device.upsert({
    where: { tradingAccountId: demoAccount.id },
    update: {
      status: "PAIRED",
      deviceSecretEnc: encryptString(deviceSecret),
      pairingCodeHash: null,
      eaVersion: "2.0.0",
      linkVersion: "2.0.0",
      terminalBuild: "4410",
      lastSeenAt: new Date(),
      lastIp: "127.0.0.1",
    },
    create: {
      tradingAccountId: demoAccount.id,
      status: "PAIRED",
      deviceSecretEnc: encryptString(deviceSecret),
      pairingCodeHash: hashPairingCode("SAMPLE-USED"),
      eaVersion: "2.0.0",
      linkVersion: "2.0.0",
      terminalBuild: "4410",
      lastSeenAt: new Date(),
      lastIp: "127.0.0.1",
    },
  });

  const now = new Date();
  const snapshot = {
    schema: 1,
    sampleData: true,
    eaTime: now.toISOString(),
    account: {
      login: "51234567",
      server: "PUPrime-Demo",
      mode: "DEMO",
      currency: "USD",
      balance: 10141.6,
      equity: 10184.2,
      marginLevelPct: 2410,
      tradeAllowed: true,
    },
    guard: {
      state: "OK",
      dailyPnl: 42.6,
      dailyLossLimit: -150,
      peakDrawdownPct: 0.4,
      combinedOpenRiskPct: 0.21,
      combinedNotionalPct: 88,
    },
    metals: [
      {
        metal: "XAU",
        symbol: "XAUUSD",
        enabled: true,
        state: "MANAGING",
        paused: false,
        blockReason: null,
        spread: 0.18,
        cycleId: "XAU-20261210-0007",
        direction: "BUY",
        positions: [
          { id: "884421", volume: 0.02, open: 2650.1, sl: 2641.3, profit: 18.4, swap: 0 },
        ],
        basketPnl: 18.4,
        basketTarget: 30,
        basketStop: -25,
        cyclesToday: 4,
      },
      {
        metal: "XAG",
        symbol: "XAGUSD",
        enabled: true,
        state: "COOLDOWN",
        paused: false,
        blockReason: null,
        spread: 0.021,
        positions: [],
        cyclesToday: 2,
      },
    ],
    settings: { appliedVersion: 1, profile: "both_conservative" },
    lastError: null,
    versions: { ea: "2.0.0", link: "2.0.0", terminal: 4410 },
  };

  await prisma.telemetrySnapshot.deleteMany({ where: { tradingAccountId: demoAccount.id, sampleData: true } });
  await prisma.livePosition.deleteMany({ where: { tradingAccountId: demoAccount.id, sampleData: true } });
  await prisma.basket.deleteMany({ where: { tradingAccountId: demoAccount.id, sampleData: true } });
  await prisma.tradeEvent.deleteMany({ where: { tradingAccountId: demoAccount.id, sampleData: true } });
  await prisma.dailyStat.deleteMany({ where: { tradingAccountId: demoAccount.id, sampleData: true } });

  await prisma.accountStatus.upsert({
    where: { tradingAccountId: demoAccount.id },
    update: {
      lastSeenAt: now,
      equity: "10184.20",
      balance: "10141.60",
      marginLevel: "2410.00",
      guardState: "OK",
      goldState: "MANAGING",
      silverState: "COOLDOWN",
      dailyPnl: "42.60",
      drawdownPct: "0.4000",
      openRiskPct: "0.2100",
      linkHealth: "ONLINE",
      currency: "USD",
      sampleData: true,
      lastError: null,
    },
    create: {
      tradingAccountId: demoAccount.id,
      lastSeenAt: now,
      equity: "10184.20",
      balance: "10141.60",
      marginLevel: "2410.00",
      guardState: "OK",
      goldState: "MANAGING",
      silverState: "COOLDOWN",
      dailyPnl: "42.60",
      drawdownPct: "0.4000",
      openRiskPct: "0.2100",
      linkHealth: "ONLINE",
      currency: "USD",
      sampleData: true,
    },
  });

  await prisma.telemetrySnapshot.create({
    data: {
      tradingAccountId: demoAccount.id,
      eaTime: now,
      json: snapshot,
      sampleData: true,
    },
  });

  await prisma.livePosition.create({
    data: {
      tradingAccountId: demoAccount.id,
      positionId: "884421",
      basketCycleId: "XAU-20261210-0007",
      symbol: "XAUUSD",
      direction: "BUY",
      volume: "0.02",
      openPrice: "2650.10",
      sl: "2641.30",
      profit: "18.40",
      swap: "0",
      openedAt: new Date(now.getTime() - 12 * 60 * 1000),
      sampleData: true,
    },
  });

  await prisma.basket.create({
    data: {
      tradingAccountId: demoAccount.id,
      cycleId: "XAU-20261210-0007",
      metal: "XAU",
      direction: "BUY",
      openedAt: new Date(now.getTime() - 12 * 60 * 1000),
      positionsCount: 1,
      maxLots: "0.02",
      signalScore: 74,
      sizingShare: "0.75",
      initialRiskBudget: "25.00",
      entryLatencyMs: 420,
      entryMode: "BAR_CLOSE",
      sampleData: true,
    },
  });

  const closed = [
    { cycleId: "XAU-20261209-0003", metal: "XAU" as const, pnl: "22.10", reason: "TARGET", daysAgo: 1 },
    { cycleId: "XAG-20261209-0002", metal: "XAG" as const, pnl: "-8.40", reason: "STOP", daysAgo: 1 },
    { cycleId: "XAU-20261208-0002", metal: "XAU" as const, pnl: "15.00", reason: "TARGET", daysAgo: 2 },
    { cycleId: "XAG-20261208-0001", metal: "XAG" as const, pnl: "6.20", reason: "TARGET", daysAgo: 2 },
    { cycleId: "XAU-20261207-0001", metal: "XAU" as const, pnl: "-11.50", reason: "AGE_LIMIT", daysAgo: 3 },
  ];
  for (const row of closed) {
    const openedAt = new Date(now.getTime() - row.daysAgo * 24 * 60 * 60 * 1000);
    const closedAt = new Date(openedAt.getTime() + 18 * 60 * 1000);
    await prisma.basket.create({
      data: {
        tradingAccountId: demoAccount.id,
        cycleId: row.cycleId,
        metal: row.metal,
        direction: "BUY",
        openedAt,
        closedAt,
        positionsCount: 1,
        maxLots: "0.02",
        netPnl: row.pnl,
        commission: "-0.40",
        swap: "0",
        slippagePts: "1.2",
        exitReason: row.reason,
        signalScore: 71,
        sizingShare: "0.75",
        initialRiskBudget: "25.00",
        entryLatencyMs: 510,
        entryMode: "BAR_CLOSE",
        sampleData: true,
      },
    });
  }

  for (let day = 1; day <= 7; day += 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - day));
    await prisma.dailyStat.create({
      data: {
        tradingAccountId: demoAccount.id,
        date,
        metal: null,
        cycles: 3,
        wins: 2,
        losses: 1,
        netPnl: day % 3 === 0 ? "-4.20" : "12.40",
        maxDrawdownPct: "0.80",
        newsBlockedMinutes: 30,
        grossProfit: "20.00",
        grossLoss: "7.60",
        startEquity: "10000.00",
        endEquity: "10100.00",
        netDeposits: "0",
        maxConsecWins: 2,
        maxConsecLosses: 1,
        sampleData: true,
      },
    });
  }

  await prisma.settingsDocument.deleteMany({ where: { tradingAccountId: demoAccount.id } });
  await prisma.settingsDocument.create({
    data: {
      tradingAccountId: demoAccount.id,
      version: 1,
      profile: "both_conservative",
      json: {
        profile: "both_conservative",
        XAU: { MaxBasketRiskPct: 0.25, MaxPositions: 2, MinSignalScore: 65 },
        XAG: { MaxBasketRiskPct: 0.2, MaxPositions: 2, MinSignalScore: 70 },
        account: { AccountDailyLossLimitPct: 1.5, AccountMaxPeakDrawdownPct: 4 },
      },
      signature: "sample-signature",
      createdById: demo.id,
      appliedVersion: 1,
      appliedAt: now,
    },
  });

  await prisma.notification.deleteMany({ where: { userId: demo.id, type: "SAMPLE_SEEDED" } });
  await prisma.notification.create({
    data: {
      userId: demo.id,
      type: "SAMPLE_SEEDED",
      severity: "INFO",
      title: "Sample data is loaded",
      body: "This dashboard is showing sample demo telemetry, not a live terminal.",
      channel: "IN_APP",
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      actorRole: "ADMIN",
      action: "SEED_SAMPLE_DATA",
      targetType: "TradingAccount",
      targetId: demoAccount.id,
      after: { note: "Sample data refresh", pendingAccountId: pendingAccount.id },
    },
  });

  console.log("Seeded sample admin and three subscribers.");
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
