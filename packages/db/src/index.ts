import { existsSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

const envFile = new URL("../.env", import.meta.url);
if (!process.env.DATABASE_URL && existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export { PrismaClient };
export type { Role } from "@prisma/client";
export {
  buildControlEnvelope,
  revokeDevice,
  saveAppSetting,
  saveReferral,
  saveRiskBound,
  setKillSwitch,
  suspendUser,
} from "./admin.js";
export type { ControlEnvelope } from "./admin.js";
export { applySettingsVersion, confirmGoLive, goLiveEligibility, issueCommand, saveSettings } from "./controls.js";
export {
  detectOfflineAccounts,
  loadTicket,
  markNotificationsRead,
  NOTIFICATION_TYPES,
  notify,
  openTicket,
  publishAnnouncement,
  replyTicket,
  resolveTicket,
  saveNotificationPreference,
} from "./notify.js";
export { loadDashboard, loadOneAccount } from "./dashboard.js";
export type { DashboardAccount } from "./dashboard.js";
export {
  USDT_TRC20_CONTRACT,
  activatePaidAccess,
  applyCheckoutCompleted,
  confirmAccessPayment,
  decideVerification,
  importIbCsv,
  parseIbCsv,
  reviewUsdtTransfer,
  verifyStripeSignature,
} from "./verification.js";
export { loadCheckoutConfig, stripeCheckoutRedirectUrl } from "./checkout-config.js";
export type { CheckoutConfig } from "./checkout-config.js";
export {
  assertHostedConnectAllowed,
  destroyHostedCredential,
  ensureHostedInstance,
  isHostedPlanEnabled,
  loadHostedEnvelope,
  scheduleOrchestratorJob,
  storeHostedCredential,
  touchHostedCredentialUsed,
} from "./hosted.js";
export {
  applyHostingCheckoutCompleted,
  cancelHostingSubscription,
  chooseRunPlan,
  connectHostedAccount,
  disconnectHostedAccount,
  enterHostingGrace,
  ensureHostingSubscription,
  extendHostingGrace,
  issueUsdtHostingInvoice,
  listHostsForAdmin,
  loadHostedStatus,
} from "./hosting.js";
export {
  alertInstanceDegraded,
  applyHostingSafeStop,
  confirmUsdtHostingInvoice,
  runHostingStripeClock,
  shredLapsedHostedCredentials,
} from "./hosting-billing.js";
export type { HostingClockEvent } from "./hosting-billing.js";
export {
  recommendHostCapacity,
  recordBreakGlass,
  rehomeInstancesAfterHostLoss,
} from "./fleet-ops.js";
export {
  confirmTelegramLink,
  createSignalsGroupInvite,
  createTelegramLinkCode,
  dispatchTradeEventToTelegram,
  formatTradeEventMessage,
  handleTelegramUpdate,
  kickUserFromSignalsGroup,
  loadDailyPnlCalendar,
  markTelegramGroupJoined,
  notifyTelegram,
  sendTelegramMessage,
  telegramBotConfigured,
  telegramBotUsername,
  telegramSignalsGroupConfigured,
  telegramSignalsGroupId,
  unlinkTelegram,
  verifyTelegramWebhookSecret,
} from "./telegram.js";
export {
  enforceAccessExpiry,
  pauseUserBots,
  revokeAccessOnExpiry,
  syncAccessExpiryFromHosting,
  tradingAccountBotAllowed,
  userAccessEntitled,
} from "./access-enforcement.js";
