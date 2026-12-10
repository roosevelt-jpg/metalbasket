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
  const priceRow = await prisma.appSetting.findUnique({ where: { key: "PAID_PRICE_USD" } });
  const wallet = await prisma.appSetting.findUnique({ where: { key: "USDT_WALLET_ADDRESS" } });
  const auto = await prisma.appSetting.findUnique({ where: { key: "USDT_AUTO_VERIFY" } });
  const amount = typeof priceRow?.value === "number" ? priceRow.value : 50;
  const status = auto?.value === true ? "PENDING" : "NEEDS_REVIEW";
  await prisma.payment.create({
    data: {
      userId: user.id,
      tradingAccountId: account.id,
      method: "USDT",
      amount,
      currency: "USD",
      status,
      network: "TRC20",
      txHash: hash,
      toAddress: typeof wallet?.value === "string" ? wallet.value : null,
      autoVerifyResult: auto?.value === true ? "queued" : "manual",
    },
  });
  revalidatePath("/onboarding");
  return { status };
}

export async function startCardCheckout(): Promise<{ error: string }> {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  if (!key || key.startsWith("dummy") || key.includes("dummy")) {
    return { error: "Card checkout needs a Stripe secret that is not the dummy value in .env.example." };
  }
  return { error: "Stripe Checkout is not called from this environment." };
}

export async function generatePairingCode(): Promise<{ error?: string; code?: string; expiresAt?: string }> {
  const user = await requireUser();
  const account = await prisma.tradingAccount.findFirst({
    where: { userId: user.id, referralStatus: "VERIFIED" },
    orderBy: { createdAt: "desc" },
    include: { device: true },
  });
  if (!account) return { error: "Pairing opens after the account is verified." };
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
