"use server";

import { auth } from "@/auth";
import { prisma } from "@metalbasket/db";
import { hashPairingCode } from "@metalbasket/shared/crypto";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  return session.user;
}

export async function logReferralClick() {
  const user = await requireUser();
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      actorRole: user.role,
      action: "REFERRAL_LINK_CLICKED",
      targetType: "ReferralConfig",
    },
  });
}

export async function recordCompatibilityCheck(formData: FormData): Promise<{ error?: string; result?: string }> {
  const user = await requireUser();
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const login = String(formData.get("login") ?? "").trim();
  const server = String(formData.get("server") ?? "").trim();
  if (!/^\d{5,12}$/.test(login)) return { error: "MT5 login must be 5 to 12 digits." };
  if (!server) return { error: "Enter the server name." };
  const match = /^MB1\.(HEDGING|NETTING|UNKNOWN)(?:\.([A-Z0-9]+))?(?:\.([A-Z0-9]+))?$/.exec(code);
  if (!match) return { error: "That check code is not from the MetalBasket checker." };
  const mode = match[1] === "HEDGING" ? "HEDGING" : match[1] === "NETTING" ? "NETTING" : "UNKNOWN";
  const gold = match[2] ?? null;
  const silver = match[3] ?? null;
  const result = mode === "NETTING" ? "UNSUPPORTED" : mode === "HEDGING" && gold && silver ? "COMPATIBLE" : "WARNING";
  await prisma.compatibilityCheck.create({
    data: {
      userId: user.id,
      checkCode: code,
      mt5Login: login,
      server,
      marginMode: mode,
      goldSymbol: gold,
      silverSymbol: silver,
      contractSizes: {},
      minLots: {},
      result,
    },
  });
  revalidatePath("/onboarding");
  return { result };
}

export async function submitTradingAccount(formData: FormData): Promise<{ error?: string }> {
  const user = await requireUser();
  const login = String(formData.get("login") ?? "").trim();
  const server = String(formData.get("server") ?? "").trim();
  const accountType = String(formData.get("accountType") ?? "");
  const path = String(formData.get("path") ?? "");
  if (!/^\d{5,12}$/.test(login)) return { error: "MT5 login must be 5 to 12 digits." };
  if (server.length < 3 || server.length > 64) return { error: "Enter the MT5 server name." };
  if (accountType !== "DEMO" && accountType !== "LIVE") return { error: "Choose demo or live." };
  if (path !== "REFERRAL" && path !== "PAID") return { error: "Choose an access path first." };
  const existing = await prisma.tradingAccount.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  if (existing && existing.referralStatus !== "REJECTED" && existing.referralStatus !== "NOT_SUBMITTED") {
    return { error: "This account is already submitted." };
  }
  const capRow = await prisma.appSetting.findUnique({ where: { key: "MAX_ACCOUNTS_PER_USER" } });
  const cap = typeof capRow?.value === "number" ? capRow.value : 3;
  const count = await prisma.tradingAccount.count({ where: { userId: user.id } });
  if (!existing && count >= cap) return { error: `You can add at most ${cap} accounts.` };
  const broker = server.toLowerCase().includes("puprime") || server.toLowerCase().includes("pu prime") ? "PU_PRIME" : "OTHER";
  const data = {
    broker,
    brokerName: broker === "PU_PRIME" ? "PU Prime" : server,
    mt5Login: login,
    mt5Server: server,
    accountType,
    currency: "USD",
    accessPath: path,
    referralStatus: path === "REFERRAL" ? "PENDING" : "NOT_SUBMITTED",
    rejectionReason: null,
  } as const;
  try {
    if (existing) {
      await prisma.tradingAccount.update({ where: { id: existing.id }, data });
    } else {
      await prisma.tradingAccount.create({ data: { ...data, userId: user.id } });
    }
  } catch {
    return { error: "That login and server are already registered." };
  }
  revalidatePath("/onboarding");
  return {};
}

export async function submitUsdtPayment(formData: FormData): Promise<{ error?: string; status?: string }> {
  const user = await requireUser();
  const hash = String(formData.get("txHash") ?? "").trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hash)) return { error: "A TRC20 transaction hash is 64 hex characters." };
  const account = await prisma.tradingAccount.findFirst({
    where: { userId: user.id, accessPath: "PAID" },
    orderBy: { createdAt: "desc" },
  });
  if (!account) return { error: "Submit the MT5 account before paying." };
  const existing = await prisma.payment.findUnique({ where: { txHash: hash } });
  if (existing) {
    if (existing.userId !== user.id) return { error: "That transaction hash is already used." };
    return { status: existing.status };
  }
  const { loadCheckoutConfig } = await import("@metalbasket/db");
  const config = await loadCheckoutConfig();
  const auto = await prisma.appSetting.findUnique({ where: { key: "USDT_AUTO_VERIFY" } });
  const status = auto?.value === true ? "PENDING" : "NEEDS_REVIEW";
  await prisma.payment.create({
    data: {
      userId: user.id,
      tradingAccountId: account.id,
      method: "USDT",
      amount: config.priceUsd,
      currency: "USD",
      status,
      network: config.usdtNetwork,
      txHash: hash,
      toAddress: config.usdtWalletAddress,
      autoVerifyResult: auto?.value === true ? "queued" : "manual",
    },
  });
  revalidatePath("/onboarding");
  return { status };
}

export async function startCardCheckout(): Promise<{ error?: string; url?: string }> {
  const user = await requireUser();
  const account = await prisma.tradingAccount.findFirst({
    where: { userId: user.id, accessPath: "PAID" },
    orderBy: { createdAt: "desc" },
  });
  if (!account) return { error: "Submit the MT5 account before paying." };
  const { loadCheckoutConfig, stripeCheckoutRedirectUrl } = await import("@metalbasket/db");
  const config = await loadCheckoutConfig();
  const url = stripeCheckoutRedirectUrl({
    paymentLink: config.stripePaymentLink,
    accountId: account.id,
    email: user.email,
  });
  if (!url) {
    return {
      error:
        "Admin has not set a Stripe payment link yet (STRIPE_PAYMENT_LINK in Admin → Settings). Ask support, or pay with USDT.",
    };
  }
  // Record a pending Stripe row so staff can match the Payment Link return / webhook.
  const existing = await prisma.payment.findFirst({
    where: { tradingAccountId: account.id, method: "STRIPE", status: { in: ["PENDING", "NEEDS_REVIEW"] } },
  });
  if (!existing) {
    await prisma.payment.create({
      data: {
        userId: user.id,
        tradingAccountId: account.id,
        method: "STRIPE",
        amount: config.priceUsd,
        currency: "USD",
        status: "PENDING",
        stripeCheckoutSessionId: `plink_pending_${account.id}_${Date.now()}`,
      },
    });
  }
  revalidatePath("/onboarding");
  return { url };
}

/** Subscriber returns from Stripe Payment Link — poll / wait for webhook or staff confirm. */
export async function markStripeCheckoutReturned(): Promise<{
  error?: string;
  status?: string;
  redirectTo?: string;
}> {
  const user = await requireUser();
  const payment = await prisma.payment.findFirst({
    where: { userId: user.id, method: "STRIPE" },
    orderBy: { createdAt: "desc" },
  });
  if (!payment) return { error: "No card payment found yet." };
  if (payment.status === "CONFIRMED") {
    const { activatePaidAccess } = await import("@metalbasket/db");
    const activated = await activatePaidAccess({ paymentId: payment.id });
    return { status: "CONFIRMED", redirectTo: activated.redirectTo };
  }
  return {
    status: payment.status,
    redirectTo: "/onboarding",
  };
}

export async function generatePairingCode(): Promise<{ error?: string; code?: string; expiresAt?: string }> {
  const user = await requireUser();
  const account = await prisma.tradingAccount.findFirst({
    where: {
      userId: user.id,
      OR: [
        { referralStatus: "VERIFIED" },
        { accessPath: "PAID", payments: { some: { status: "CONFIRMED" } } },
      ],
    },
    orderBy: { createdAt: "desc" },
    include: { device: true },
  });
  if (!account) return { error: "Pairing opens after payment is confirmed or referral is verified." };
  if (account.device?.status === "PAIRED") return { error: "This account is already paired." };
  const code = randomBytes(4).toString("hex");
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  const pairingCodeHash = hashPairingCode(code);
  if (account.device) {
    await prisma.device.update({
      where: { id: account.device.id },
      data: { pairingCodeHash, pairingExpiresAt: expiresAt, status: "PENDING" },
    });
  } else {
    await prisma.device.create({
      data: { tradingAccountId: account.id, pairingCodeHash, pairingExpiresAt: expiresAt, status: "PENDING" },
    });
  }
  return { code, expiresAt: expiresAt.toISOString() };
}
