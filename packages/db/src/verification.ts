import { createHmac, timingSafeEqual } from "node:crypto";
import type { Role } from "@prisma/client";
import { prisma } from "./index.js";

export const USDT_TRC20_CONTRACT = "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t";

export type IbRow = { login: string; server: string | null };

export function parseIbCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const headerLine = lines[0];
  if (!headerLine) return { headers: [], rows: [] };
  const headers = splitCsvLine(headerLine);
  const rows = lines.slice(1).map((line) => {
    const cells = splitCsvLine(line);
    return Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""]));
  });
  return { headers, rows };
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      quoted = !quoted;
      continue;
    }
    if (char === "," && !quoted) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  cells.push(current.trim());
  return cells;
}

export async function importIbCsv(input: {
  actorId: string;
  fileName: string;
  csv: string;
  loginColumn: string;
  serverColumn?: string;
}) {
  const parsed = parseIbCsv(input.csv);
  if (!parsed.headers.includes(input.loginColumn)) {
    throw new Error(`Column ${input.loginColumn} is not in the file.`);
  }
  const rows: IbRow[] = parsed.rows
    .map((row) => ({
      login: row[input.loginColumn] ?? "",
      server: input.serverColumn ? row[input.serverColumn] || null : null,
    }))
    .filter((row) => /^\d{5,12}$/.test(row.login));
  const created = await prisma.ibClientImport.create({
    data: {
      uploadedById: input.actorId,
      source: "CSV",
      fileName: input.fileName,
      rowCount: rows.length,
      matchedCount: 0,
    },
  });
  let matchedCount = 0;
  for (const row of rows) {
    const account = await prisma.tradingAccount.findFirst({
      where: {
        mt5Login: row.login,
        referralStatus: "PENDING",
        ...(row.server ? { mt5Server: row.server } : {}),
      },
    });
    if (account) matchedCount += 1;
    await prisma.ibClientRow.create({
      data: { importId: created.id, mt5Login: row.login, mt5Server: row.server },
    });
  }
  return prisma.ibClientImport.update({
    where: { id: created.id },
    data: { matchedCount },
  });
}

export async function decideVerification(input: {
  accountId: string;
  actorId: string;
  actorRole: Role;
  decision: "approve" | "reject";
  reason?: string;
}) {
  if (input.decision === "reject" && !input.reason?.trim()) {
    throw new Error("A rejection needs a reason.");
  }
  const before = await prisma.tradingAccount.findUnique({ where: { id: input.accountId } });
  if (!before) throw new Error("Account not found.");
  const updated = await prisma.tradingAccount.update({
    where: { id: input.accountId },
    data:
      input.decision === "approve"
        ? {
            referralStatus: "VERIFIED",
            verifiedAt: new Date(),
            verifiedById: input.actorId,
            rejectionReason: null,
          }
        : { referralStatus: "REJECTED", rejectionReason: input.reason?.trim() },
  });
  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: input.decision === "approve" ? "VERIFICATION_APPROVED" : "VERIFICATION_REJECTED",
      targetType: "TradingAccount",
      targetId: input.accountId,
      before: { referralStatus: before.referralStatus },
      after: { referralStatus: updated.referralStatus, reason: updated.rejectionReason },
    },
  });
  return updated;
}

export function verifyStripeSignature(payload: string, header: string, secret: string, now = Date.now()): boolean {
  const parts = Object.fromEntries(
    header.split(",").map((part) => {
      const [key, value] = part.split("=");
      return [key, value];
    }),
  );
  const timestamp = parts.t;
  const signature = parts.v1;
  if (!timestamp || !signature) return false;
  const age = Math.abs(now - Number(timestamp) * 1000);
  if (!Number.isFinite(age) || age > 5 * 60 * 1000) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
  const left = Buffer.from(expected);
  const right = Buffer.from(signature);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Unlock EA install/pairing after a confirmed access payment. */
export async function activatePaidAccess(input: {
  paymentId: string;
  actorId?: string;
}) {
  const payment = await prisma.payment.findUnique({ where: { id: input.paymentId } });
  if (!payment) throw new Error("Payment not found.");
  if (payment.status !== "CONFIRMED") {
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: "CONFIRMED", reviewedAt: new Date(), reviewedById: input.actorId ?? null },
    });
  }
  await prisma.tradingAccount.update({
    where: { id: payment.tradingAccountId },
    data: {
      referralStatus: "VERIFIED",
      verifiedAt: new Date(),
      verifiedById: input.actorId ?? null,
      status: "ACTIVE",
    },
  });
  await prisma.user.update({
    where: { id: payment.userId },
    data: { status: "ACTIVE" },
  });
  return {
    paymentId: payment.id,
    tradingAccountId: payment.tradingAccountId,
    userId: payment.userId,
    redirectTo: `/app/accounts/${payment.tradingAccountId}?activated=1`,
  };
}

export async function confirmAccessPayment(input: {
  paymentId: string;
  actorId: string;
  actorRole: Role;
}) {
  if (input.actorRole !== "ADMIN" && input.actorRole !== "SUPPORT") {
    throw new Error("Only staff can confirm a payment.");
  }
  const payment = await prisma.payment.findUnique({ where: { id: input.paymentId } });
  if (!payment) throw new Error("Payment not found.");
  if (payment.status === "CONFIRMED") {
    return activatePaidAccess({ paymentId: payment.id, actorId: input.actorId });
  }
  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      status: "CONFIRMED",
      reviewedAt: new Date(),
      reviewedById: input.actorId,
      autoVerifyResult: "admin_confirmed",
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: "PAYMENT_CONFIRMED",
      targetType: "Payment",
      targetId: payment.id,
      after: { method: payment.method, amount: payment.amount.toString() },
    },
  });
  return activatePaidAccess({ paymentId: payment.id, actorId: input.actorId });
}

export async function applyCheckoutCompleted(event: {
  id: string;
  accountId: string;
  paymentIntentId: string;
  checkoutSessionId: string;
  amountUsd: number;
}) {
  const seen = await prisma.stripeEvent.findUnique({ where: { eventId: event.id } });
  if (seen?.processedAt) return { alreadyProcessed: true as const };
  await prisma.stripeEvent.upsert({
    where: { eventId: event.id },
    create: { eventId: event.id, type: "checkout.session.completed" },
    update: {},
  });
  const existing = await prisma.payment.findUnique({
    where: { stripePaymentIntentId: event.paymentIntentId },
  });
  if (existing) {
    await prisma.stripeEvent.update({ where: { eventId: event.id }, data: { processedAt: new Date() } });
    if (existing.status === "CONFIRMED") {
      const activated = await activatePaidAccess({ paymentId: existing.id });
      return { alreadyProcessed: true as const, ...activated };
    }
    return { alreadyProcessed: true as const, paymentId: existing.id };
  }
  const account = await prisma.tradingAccount.findUnique({ where: { id: event.accountId } });
  if (!account) throw new Error("Checkout referenced an unknown account.");
  try {
    const payment = await prisma.payment.create({
      data: {
        userId: account.userId,
        tradingAccountId: account.id,
        method: "STRIPE",
        amount: event.amountUsd,
        currency: "USD",
        status: "CONFIRMED",
        stripePaymentIntentId: event.paymentIntentId,
        stripeCheckoutSessionId: event.checkoutSessionId,
      },
    });
    await prisma.stripeEvent.update({ where: { eventId: event.id }, data: { processedAt: new Date() } });
    const activated = await activatePaidAccess({ paymentId: payment.id });
    return { alreadyProcessed: false as const, ...activated };
  } catch (error) {
    const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
    if (code === "P2002") return { alreadyProcessed: true as const };
    throw error;
  }
}

export type ChainTransfer = {
  txHash: string;
  to: string;
  amount: number;
  tokenContract: string;
  confirmations: number;
  blockTime: Date;
};

export async function reviewUsdtTransfer(txHash: string, transfer: ChainTransfer | null) {
  const payment = await prisma.payment.findUnique({ where: { txHash } });
  if (!payment) return { error: "Unknown transaction" as const };
  if (payment.status === "CONFIRMED") return { alreadyProcessed: true as const, paymentId: payment.id };
  const [walletRow, confirmationsRow] = await Promise.all([
    prisma.appSetting.findUnique({ where: { key: "USDT_WALLET_ADDRESS" } }),
    prisma.appSetting.findUnique({ where: { key: "USDT_MIN_CONFIRMATIONS" } }),
  ]);
  const wallet = typeof walletRow?.value === "string" ? walletRow.value : "";
  const minConfirmations = typeof confirmationsRow?.value === "number" ? confirmationsRow.value : 20;
  const reasons: string[] = [];
  if (!transfer || transfer.txHash !== txHash) reasons.push("not found");
  else {
    if (transfer.tokenContract !== USDT_TRC20_CONTRACT) reasons.push("token");
    if (transfer.to !== wallet) reasons.push("recipient");
    if (transfer.amount + 1e-6 < Number(payment.amount)) reasons.push("amount");
    if (transfer.confirmations < minConfirmations) reasons.push("confirmations");
    if (transfer.blockTime < payment.createdAt) reasons.push("block time");
  }
  if (reasons.length > 0) {
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: "NEEDS_REVIEW", autoVerifyResult: reasons.join(", ") },
    });
    return { status: "NEEDS_REVIEW" as const, reasons };
  }
  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      status: "CONFIRMED",
      confirmations: transfer?.confirmations,
      toAddress: transfer?.to,
      tokenContract: transfer?.tokenContract,
      onchainAmount: transfer?.amount,
      blockTime: transfer?.blockTime,
      autoVerifyResult: "confirmed",
    },
  });
  const activated = await activatePaidAccess({ paymentId: payment.id });
  return {
    status: "CONFIRMED" as const,
    alreadyProcessed: false as const,
    ...activated,
  };
}
