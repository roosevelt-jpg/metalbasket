-- CreateEnum
CREATE TYPE "Role" AS ENUM ('USER', 'SUPPORT', 'ADMIN');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ONBOARDING', 'ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "ConsentKind" AS ENUM ('TERMS', 'PRIVACY', 'RISK', 'REFERRAL_DISCLOSURE', 'LIVE_RISK', 'HOSTED_AUTHORISATION');

-- CreateEnum
CREATE TYPE "BrokerName" AS ENUM ('PU_PRIME', 'OTHER');

-- CreateEnum
CREATE TYPE "AccountType" AS ENUM ('DEMO', 'LIVE');

-- CreateEnum
CREATE TYPE "ReferralStatus" AS ENUM ('NOT_SUBMITTED', 'PENDING', 'VERIFIED', 'REJECTED', 'REVOKED');

-- CreateEnum
CREATE TYPE "AccessPath" AS ENUM ('REFERRAL', 'PAID');

-- CreateEnum
CREATE TYPE "MarginMode" AS ENUM ('HEDGING', 'NETTING', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "TradingAccountStatus" AS ENUM ('ACTIVE', 'DISABLED');

-- CreateEnum
CREATE TYPE "RunPlan" AS ENUM ('SELF_INSTALL', 'HOSTED');

-- CreateEnum
CREATE TYPE "DeviceStatus" AS ENUM ('PENDING', 'PAIRED', 'REVOKED');

-- CreateEnum
CREATE TYPE "LinkHealth" AS ENUM ('ONLINE', 'STALE', 'OFFLINE');

-- CreateEnum
CREATE TYPE "Metal" AS ENUM ('XAU', 'XAG');

-- CreateEnum
CREATE TYPE "CommandType" AS ENUM ('PAUSE', 'RESUME', 'STOP_BASKET');

-- CreateEnum
CREATE TYPE "CommandScope" AS ENUM ('ALL', 'XAU', 'XAG');

-- CreateEnum
CREATE TYPE "CommandStatus" AS ENUM ('PENDING', 'DELIVERED', 'APPLIED', 'REJECTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "RiskScopeKind" AS ENUM ('GLOBAL', 'ACCOUNT');

-- CreateEnum
CREATE TYPE "NotificationSeverity" AS ENUM ('INFO', 'WARNING', 'CRITICAL');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('IN_APP', 'EMAIL');

-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'WAITING_ON_USER', 'RESOLVED');

-- CreateEnum
CREATE TYPE "TicketPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH');

-- CreateEnum
CREATE TYPE "AnnouncementAudience" AS ENUM ('ALL', 'LIVE', 'DEMO');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('STRIPE', 'USDT');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'NEEDS_REVIEW', 'AWAITING_TOPUP', 'CONFIRMED', 'REJECTED', 'REFUNDED', 'DISPUTED');

-- CreateEnum
CREATE TYPE "CheckResult" AS ENUM ('COMPATIBLE', 'WARNING', 'UNSUPPORTED');

-- CreateEnum
CREATE TYPE "ImportSource" AS ENUM ('CSV', 'MANUAL');

-- CreateEnum
CREATE TYPE "HostStatus" AS ENUM ('HEALTHY', 'UNHEALTHY', 'DRAINING', 'MAINTENANCE');

-- CreateEnum
CREATE TYPE "InstanceStatus" AS ENUM ('QUEUED', 'STARTING', 'LOGGING_IN', 'RUNNING', 'DEGRADED', 'STOPPING', 'STOPPED', 'CREDENTIALS_INVALID');

-- CreateEnum
CREATE TYPE "JobType" AS ENUM ('PROVISION', 'RESTART', 'MOVE', 'DEPROVISION', 'UPDATE_PASSWORD');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'PAST_DUE', 'GRACE', 'SUSPENDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('OPEN', 'PAID', 'OVERDUE', 'VOID');

-- CreateEnum
CREATE TYPE "SetupMethod" AS ENUM ('MANUAL', 'AUTO');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" TIMESTAMP(3),
    "name" TEXT,
    "image" TEXT,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "country" TEXT,
    "status" "UserStatus" NOT NULL DEFAULT 'ONBOARDING',
    "totpSecretEnc" TEXT,
    "totpEnabled" BOOLEAN NOT NULL DEFAULT false,
    "recoveryCodeHashes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationToken" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
);

-- CreateTable
CREATE TABLE "StepUpGrant" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StepUpGrant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlockedSignupAttempt" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlockedSignupAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConsentRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "ConsentKind" NOT NULL,
    "version" TEXT NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip" TEXT,

    CONSTRAINT "ConsentRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReferralConfig" (
    "id" TEXT NOT NULL,
    "broker" "BrokerName" NOT NULL DEFAULT 'PU_PRIME',
    "referralUrl" TEXT NOT NULL,
    "ibCode" TEXT NOT NULL,
    "disclosureText" TEXT NOT NULL,
    "instructionsMarkdown" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReferralConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TradingAccount" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "broker" "BrokerName" NOT NULL,
    "brokerName" TEXT NOT NULL,
    "mt5Login" TEXT NOT NULL,
    "mt5Server" TEXT NOT NULL,
    "accountType" "AccountType" NOT NULL,
    "currency" TEXT NOT NULL,
    "referralStatus" "ReferralStatus" NOT NULL DEFAULT 'NOT_SUBMITTED',
    "verifiedById" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "liveApprovedAt" TIMESTAMP(3),
    "status" "TradingAccountStatus" NOT NULL DEFAULT 'ACTIVE',
    "accessPath" "AccessPath" NOT NULL,
    "marginMode" "MarginMode" NOT NULL DEFAULT 'UNKNOWN',
    "goldSymbol" TEXT,
    "silverSymbol" TEXT,
    "plan" "RunPlan" NOT NULL DEFAULT 'SELF_INSTALL',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TradingAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IbClientImport" (
    "id" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "source" "ImportSource" NOT NULL,
    "fileName" TEXT NOT NULL,
    "rowCount" INTEGER NOT NULL,
    "matchedCount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IbClientImport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IbClientRow" (
    "id" TEXT NOT NULL,
    "importId" TEXT NOT NULL,
    "mt5Login" TEXT NOT NULL,
    "mt5Server" TEXT,
    "clientName" TEXT,
    "openedAt" TIMESTAMP(3),

    CONSTRAINT "IbClientRow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Device" (
    "id" TEXT NOT NULL,
    "tradingAccountId" TEXT NOT NULL,
    "pairingCodeHash" TEXT,
    "pairingExpiresAt" TIMESTAMP(3),
    "deviceSecretEnc" TEXT,
    "status" "DeviceStatus" NOT NULL DEFAULT 'PENDING',
    "eaVersion" TEXT,
    "linkVersion" TEXT,
    "terminalBuild" TEXT,
    "lastSeenAt" TIMESTAMP(3),
    "lastIp" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RiskBounds" (
    "id" TEXT NOT NULL,
    "scope" "RiskScopeKind" NOT NULL,
    "tradingAccountId" TEXT,
    "param" TEXT NOT NULL,
    "metal" "Metal",
    "min" DECIMAL(18,6) NOT NULL,
    "max" DECIMAL(18,6) NOT NULL,
    "defaultValue" DECIMAL(18,6) NOT NULL,
    "locked" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RiskBounds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SettingsDocument" (
    "id" TEXT NOT NULL,
    "tradingAccountId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "profile" TEXT NOT NULL,
    "json" JSONB NOT NULL,
    "signature" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "appliedVersion" INTEGER,
    "appliedAt" TIMESTAMP(3),

    CONSTRAINT "SettingsDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ControlCommand" (
    "id" TEXT NOT NULL,
    "tradingAccountId" TEXT NOT NULL,
    "type" "CommandType" NOT NULL,
    "scope" "CommandScope" NOT NULL,
    "nonce" TEXT NOT NULL,
    "issuedById" TEXT NOT NULL,
    "issuedByRole" "Role" NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "status" "CommandStatus" NOT NULL DEFAULT 'PENDING',
    "eaResult" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ControlCommand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FleetControl" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "killSwitchActive" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT,
    "setById" TEXT,
    "setAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FleetControl_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccountStatus" (
    "tradingAccountId" TEXT NOT NULL,
    "lastSeenAt" TIMESTAMP(3),
    "equity" DECIMAL(18,2),
    "balance" DECIMAL(18,2),
    "marginLevel" DECIMAL(18,2),
    "guardState" TEXT,
    "goldState" TEXT,
    "silverState" TEXT,
    "dailyPnl" DECIMAL(18,2),
    "drawdownPct" DECIMAL(18,4),
    "openRiskPct" DECIMAL(18,4),
    "linkHealth" "LinkHealth" NOT NULL DEFAULT 'OFFLINE',
    "lastError" TEXT,
    "currency" TEXT,
    "sampleData" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AccountStatus_pkey" PRIMARY KEY ("tradingAccountId")
);

-- CreateTable
CREATE TABLE "TelemetrySnapshot" (
    "id" TEXT NOT NULL,
    "tradingAccountId" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "eaTime" TIMESTAMP(3) NOT NULL,
    "json" JSONB NOT NULL,
    "sampleData" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "TelemetrySnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LivePosition" (
    "id" TEXT NOT NULL,
    "tradingAccountId" TEXT NOT NULL,
    "positionId" TEXT NOT NULL,
    "basketCycleId" TEXT,
    "symbol" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "volume" DECIMAL(18,4) NOT NULL,
    "openPrice" DECIMAL(18,5) NOT NULL,
    "sl" DECIMAL(18,5) NOT NULL,
    "tp" DECIMAL(18,5),
    "profit" DECIMAL(18,2) NOT NULL,
    "swap" DECIMAL(18,2) NOT NULL,
    "openedAt" TIMESTAMP(3) NOT NULL,
    "sampleData" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "LivePosition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Basket" (
    "id" TEXT NOT NULL,
    "tradingAccountId" TEXT NOT NULL,
    "cycleId" TEXT NOT NULL,
    "metal" "Metal" NOT NULL,
    "direction" TEXT NOT NULL,
    "openedAt" TIMESTAMP(3) NOT NULL,
    "closedAt" TIMESTAMP(3),
    "positionsCount" INTEGER NOT NULL,
    "maxLots" DECIMAL(18,4) NOT NULL,
    "netPnl" DECIMAL(18,2),
    "commission" DECIMAL(18,2),
    "swap" DECIMAL(18,2),
    "slippagePts" DECIMAL(18,4),
    "exitReason" TEXT,
    "signalScore" INTEGER,
    "scoreComponents" JSONB,
    "sizingShare" DECIMAL(18,4),
    "initialRiskBudget" DECIMAL(18,2),
    "entryLatencyMs" INTEGER,
    "entryMode" TEXT,
    "sampleData" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Basket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TradeEvent" (
    "id" TEXT NOT NULL,
    "tradingAccountId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "eaTime" TIMESTAMP(3) NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "json" JSONB NOT NULL,
    "sampleData" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "TradeEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyStat" (
    "id" TEXT NOT NULL,
    "tradingAccountId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "metal" "Metal",
    "cycles" INTEGER NOT NULL,
    "wins" INTEGER NOT NULL,
    "losses" INTEGER NOT NULL,
    "netPnl" DECIMAL(18,2) NOT NULL,
    "maxDrawdownPct" DECIMAL(18,4) NOT NULL,
    "newsBlockedMinutes" INTEGER NOT NULL DEFAULT 0,
    "grossProfit" DECIMAL(18,2) NOT NULL,
    "grossLoss" DECIMAL(18,2) NOT NULL,
    "startEquity" DECIMAL(18,2) NOT NULL,
    "endEquity" DECIMAL(18,2) NOT NULL,
    "netDeposits" DECIMAL(18,2) NOT NULL,
    "maxConsecWins" INTEGER NOT NULL DEFAULT 0,
    "maxConsecLosses" INTEGER NOT NULL DEFAULT 0,
    "sampleData" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "DailyStat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "severity" "NotificationSeverity" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "link" TEXT,
    "channel" "NotificationChannel" NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationPreference" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "inApp" BOOLEAN NOT NULL DEFAULT true,
    "email" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportTicket" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tradingAccountId" TEXT,
    "subject" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "priority" "TicketPriority" NOT NULL DEFAULT 'NORMAL',
    "assignedToId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupportTicket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TicketMessage" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "attachments" JSONB,
    "internal" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TicketMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Announcement" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "severity" "NotificationSeverity" NOT NULL,
    "audience" "AnnouncementAudience" NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Announcement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "actorRole" "Role",
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT,
    "before" JSONB,
    "after" JSONB,
    "ip" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tradingAccountId" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "currency" TEXT NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "stripeCheckoutSessionId" TEXT,
    "stripePaymentIntentId" TEXT,
    "network" TEXT,
    "txHash" TEXT,
    "fromAddress" TEXT,
    "toAddress" TEXT,
    "tokenContract" TEXT,
    "onchainAmount" DECIMAL(18,6),
    "confirmations" INTEGER,
    "blockTime" TIMESTAMP(3),
    "autoVerifyResult" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompatibilityCheck" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "checkCode" TEXT NOT NULL,
    "mt5Login" TEXT NOT NULL,
    "server" TEXT NOT NULL,
    "marginMode" "MarginMode" NOT NULL,
    "goldSymbol" TEXT,
    "silverSymbol" TEXT,
    "contractSizes" JSONB NOT NULL,
    "minLots" JSONB NOT NULL,
    "result" "CheckResult" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tradingAccountId" TEXT,

    CONSTRAINT "CompatibilityCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StripeEvent" (
    "eventId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "StripeEvent_pkey" PRIMARY KEY ("eventId")
);

-- CreateTable
CREATE TABLE "HostedCredential" (
    "id" TEXT NOT NULL,
    "tradingAccountId" TEXT NOT NULL,
    "ciphertext" TEXT NOT NULL,
    "wrappedDataKey" TEXT NOT NULL,
    "kmsKeyId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "rotatedAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3),
    "destroyedAt" TIMESTAMP(3),

    CONSTRAINT "HostedCredential_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Host" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "status" "HostStatus" NOT NULL DEFAULT 'HEALTHY',
    "capacity" INTEGER NOT NULL,
    "cpuPct" DECIMAL(5,2),
    "ramPct" DECIMAL(5,2),
    "diskPct" DECIMAL(5,2),
    "brokerPingMs" INTEGER,
    "windowsBuild" TEXT,
    "mt5Build" TEXT,
    "agentVersion" TEXT,
    "lastSeenAt" TIMESTAMP(3),

    CONSTRAINT "Host_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HostedInstance" (
    "id" TEXT NOT NULL,
    "tradingAccountId" TEXT NOT NULL,
    "hostId" TEXT,
    "folderPath" TEXT NOT NULL,
    "status" "InstanceStatus" NOT NULL DEFAULT 'QUEUED',
    "startedAt" TIMESTAMP(3),
    "restartsLast24h" INTEGER NOT NULL DEFAULT 0,
    "lastRestartReason" TEXT,
    "memoryMb" INTEGER,

    CONSTRAINT "HostedInstance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrchestratorJob" (
    "id" TEXT NOT NULL,
    "type" "JobType" NOT NULL,
    "instanceId" TEXT,
    "hostId" TEXT,
    "status" "JobStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrchestratorJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HostingSubscription" (
    "id" TEXT NOT NULL,
    "tradingAccountId" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "priceUsd" DECIMAL(18,2) NOT NULL,
    "currentPeriodStart" TIMESTAMP(3) NOT NULL,
    "currentPeriodEnd" TIMESTAMP(3) NOT NULL,
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "stripeSubscriptionId" TEXT,
    "graceEndsAt" TIMESTAMP(3),

    CONSTRAINT "HostingSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HostingInvoice" (
    "id" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "amountUsd" DECIMAL(18,2) NOT NULL,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'OPEN',
    "dueAt" TIMESTAMP(3) NOT NULL,
    "paymentId" TEXT,
    "stripeInvoiceId" TEXT,

    CONSTRAINT "HostingInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SetupProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tradingAccountId" TEXT,
    "stepKey" TEXT NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "method" "SetupMethod" NOT NULL,

    CONSTRAINT "SetupProgress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Account_provider_providerAccountId_key" ON "Account"("provider", "providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_token_key" ON "VerificationToken"("token");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_identifier_token_key" ON "VerificationToken"("identifier", "token");

-- CreateIndex
CREATE INDEX "StepUpGrant_userId_expiresAt_idx" ON "StepUpGrant"("userId", "expiresAt");

-- CreateIndex
CREATE INDEX "BlockedSignupAttempt_email_expiresAt_idx" ON "BlockedSignupAttempt"("email", "expiresAt");

-- CreateIndex
CREATE INDEX "ConsentRecord_userId_kind_idx" ON "ConsentRecord"("userId", "kind");

-- CreateIndex
CREATE INDEX "TradingAccount_userId_idx" ON "TradingAccount"("userId");

-- CreateIndex
CREATE INDEX "TradingAccount_referralStatus_idx" ON "TradingAccount"("referralStatus");

-- CreateIndex
CREATE UNIQUE INDEX "TradingAccount_broker_mt5Server_mt5Login_key" ON "TradingAccount"("broker", "mt5Server", "mt5Login");

-- CreateIndex
CREATE INDEX "IbClientRow_mt5Login_idx" ON "IbClientRow"("mt5Login");

-- CreateIndex
CREATE UNIQUE INDEX "Device_tradingAccountId_key" ON "Device"("tradingAccountId");

-- CreateIndex
CREATE INDEX "RiskBounds_scope_param_metal_idx" ON "RiskBounds"("scope", "param", "metal");

-- CreateIndex
CREATE UNIQUE INDEX "SettingsDocument_tradingAccountId_version_key" ON "SettingsDocument"("tradingAccountId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "ControlCommand_nonce_key" ON "ControlCommand"("nonce");

-- CreateIndex
CREATE INDEX "ControlCommand_tradingAccountId_status_idx" ON "ControlCommand"("tradingAccountId", "status");

-- CreateIndex
CREATE INDEX "TelemetrySnapshot_tradingAccountId_receivedAt_idx" ON "TelemetrySnapshot"("tradingAccountId", "receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "LivePosition_tradingAccountId_positionId_key" ON "LivePosition"("tradingAccountId", "positionId");

-- CreateIndex
CREATE INDEX "Basket_tradingAccountId_closedAt_idx" ON "Basket"("tradingAccountId", "closedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Basket_tradingAccountId_cycleId_key" ON "Basket"("tradingAccountId", "cycleId");

-- CreateIndex
CREATE INDEX "TradeEvent_tradingAccountId_seq_idx" ON "TradeEvent"("tradingAccountId", "seq");

-- CreateIndex
CREATE UNIQUE INDEX "TradeEvent_tradingAccountId_eventId_key" ON "TradeEvent"("tradingAccountId", "eventId");

-- CreateIndex
CREATE UNIQUE INDEX "DailyStat_tradingAccountId_date_metal_key" ON "DailyStat"("tradingAccountId", "date", "metal");

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationPreference_userId_type_key" ON "NotificationPreference"("userId", "type");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_targetType_targetId_idx" ON "AuditLog"("targetType", "targetId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_stripeCheckoutSessionId_key" ON "Payment"("stripeCheckoutSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_stripePaymentIntentId_key" ON "Payment"("stripePaymentIntentId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_txHash_key" ON "Payment"("txHash");

-- CreateIndex
CREATE INDEX "Payment_userId_status_idx" ON "Payment"("userId", "status");

-- CreateIndex
CREATE INDEX "CompatibilityCheck_userId_createdAt_idx" ON "CompatibilityCheck"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "HostedCredential_tradingAccountId_key" ON "HostedCredential"("tradingAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "Host_name_key" ON "Host"("name");

-- CreateIndex
CREATE UNIQUE INDEX "HostedInstance_tradingAccountId_key" ON "HostedInstance"("tradingAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "HostingSubscription_tradingAccountId_key" ON "HostingSubscription"("tradingAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "SetupProgress_userId_tradingAccountId_stepKey_key" ON "SetupProgress"("userId", "tradingAccountId", "stepKey");

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StepUpGrant" ADD CONSTRAINT "StepUpGrant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentRecord" ADD CONSTRAINT "ConsentRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferralConfig" ADD CONSTRAINT "ReferralConfig_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradingAccount" ADD CONSTRAINT "TradingAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradingAccount" ADD CONSTRAINT "TradingAccount_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IbClientImport" ADD CONSTRAINT "IbClientImport_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IbClientRow" ADD CONSTRAINT "IbClientRow_importId_fkey" FOREIGN KEY ("importId") REFERENCES "IbClientImport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Device" ADD CONSTRAINT "Device_tradingAccountId_fkey" FOREIGN KEY ("tradingAccountId") REFERENCES "TradingAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RiskBounds" ADD CONSTRAINT "RiskBounds_tradingAccountId_fkey" FOREIGN KEY ("tradingAccountId") REFERENCES "TradingAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RiskBounds" ADD CONSTRAINT "RiskBounds_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SettingsDocument" ADD CONSTRAINT "SettingsDocument_tradingAccountId_fkey" FOREIGN KEY ("tradingAccountId") REFERENCES "TradingAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SettingsDocument" ADD CONSTRAINT "SettingsDocument_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlCommand" ADD CONSTRAINT "ControlCommand_tradingAccountId_fkey" FOREIGN KEY ("tradingAccountId") REFERENCES "TradingAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlCommand" ADD CONSTRAINT "ControlCommand_issuedById_fkey" FOREIGN KEY ("issuedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FleetControl" ADD CONSTRAINT "FleetControl_setById_fkey" FOREIGN KEY ("setById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountStatus" ADD CONSTRAINT "AccountStatus_tradingAccountId_fkey" FOREIGN KEY ("tradingAccountId") REFERENCES "TradingAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TelemetrySnapshot" ADD CONSTRAINT "TelemetrySnapshot_tradingAccountId_fkey" FOREIGN KEY ("tradingAccountId") REFERENCES "TradingAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LivePosition" ADD CONSTRAINT "LivePosition_tradingAccountId_fkey" FOREIGN KEY ("tradingAccountId") REFERENCES "TradingAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Basket" ADD CONSTRAINT "Basket_tradingAccountId_fkey" FOREIGN KEY ("tradingAccountId") REFERENCES "TradingAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradeEvent" ADD CONSTRAINT "TradeEvent_tradingAccountId_fkey" FOREIGN KEY ("tradingAccountId") REFERENCES "TradingAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyStat" ADD CONSTRAINT "DailyStat_tradingAccountId_fkey" FOREIGN KEY ("tradingAccountId") REFERENCES "TradingAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_tradingAccountId_fkey" FOREIGN KEY ("tradingAccountId") REFERENCES "TradingAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketMessage" ADD CONSTRAINT "TicketMessage_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "SupportTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketMessage" ADD CONSTRAINT "TicketMessage_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_tradingAccountId_fkey" FOREIGN KEY ("tradingAccountId") REFERENCES "TradingAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompatibilityCheck" ADD CONSTRAINT "CompatibilityCheck_tradingAccountId_fkey" FOREIGN KEY ("tradingAccountId") REFERENCES "TradingAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HostedCredential" ADD CONSTRAINT "HostedCredential_tradingAccountId_fkey" FOREIGN KEY ("tradingAccountId") REFERENCES "TradingAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HostedInstance" ADD CONSTRAINT "HostedInstance_tradingAccountId_fkey" FOREIGN KEY ("tradingAccountId") REFERENCES "TradingAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HostedInstance" ADD CONSTRAINT "HostedInstance_hostId_fkey" FOREIGN KEY ("hostId") REFERENCES "Host"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrchestratorJob" ADD CONSTRAINT "OrchestratorJob_instanceId_fkey" FOREIGN KEY ("instanceId") REFERENCES "HostedInstance"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrchestratorJob" ADD CONSTRAINT "OrchestratorJob_hostId_fkey" FOREIGN KEY ("hostId") REFERENCES "Host"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrchestratorJob" ADD CONSTRAINT "OrchestratorJob_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HostingSubscription" ADD CONSTRAINT "HostingSubscription_tradingAccountId_fkey" FOREIGN KEY ("tradingAccountId") REFERENCES "TradingAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HostingInvoice" ADD CONSTRAINT "HostingInvoice_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "HostingSubscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SetupProgress" ADD CONSTRAINT "SetupProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SetupProgress" ADD CONSTRAINT "SetupProgress_tradingAccountId_fkey" FOREIGN KEY ("tradingAccountId") REFERENCES "TradingAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
