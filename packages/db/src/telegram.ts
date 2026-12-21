import { createHash, randomBytes } from "node:crypto";
import type { NotificationSeverity } from "@prisma/client";
import { prisma } from "./index.js";

const TELEGRAM_EVENT_TYPES = new Set([
  "SIGNAL_SCORED",
  "BASKET_OPENED",
  "POSITION_FILLED",
  "POSITION_ADDED",
  "BASKET_CLOSED",
  "GUARD_TRIPPED",
  "HALTED",
  "ENTRY_BLOCKED",
]);

export function telegramBotConfigured(): boolean {
  const token = process.env.TELEGRAM_BOT_TOKEN ?? "";
  return Boolean(token) && !token.includes("dummy") && token.length > 20;
}

export function telegramBotUsername(): string {
  return process.env.TELEGRAM_BOT_USERNAME ?? "MetalBasketBot";
}

function botApiBase(): string {
  return `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}`;
}

export async function createTelegramLinkCode(userId: string): Promise<{
  code: string;
  deepLink: string;
  expiresAt: Date;
}> {
  const code = randomBytes(12).toString("hex");
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await prisma.user.update({
    where: { id: userId },
    data: { telegramLinkCode: code, telegramLinkExpiresAt: expiresAt },
  });
  return {
    code,
    deepLink: `https://t.me/${telegramBotUsername()}?start=${code}`,
    expiresAt,
  };
}

export function telegramSignalsGroupId(): string {
  return process.env.TELEGRAM_SIGNALS_GROUP_ID?.trim() ?? "";
}

export function telegramSignalsGroupConfigured(): boolean {
  return Boolean(telegramSignalsGroupId());
}

export async function unlinkTelegram(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (user?.telegramInGroup || user?.telegramChatId) {
    await kickUserFromSignalsGroup(userId).catch(() => undefined);
  }
  return prisma.user.update({
    where: { id: userId },
    data: {
      telegramChatId: null,
      telegramUsername: null,
      telegramLinkedAt: null,
      telegramLinkCode: null,
      telegramLinkExpiresAt: null,
      telegramInGroup: false,
      telegramGroupJoinedAt: null,
      telegramGroupInviteLink: null,
      telegramGroupInviteExpiresAt: null,
    },
  });
}

export async function confirmTelegramLink(input: {
  code: string;
  chatId: string;
  username?: string | null;
}) {
  const user = await prisma.user.findFirst({
    where: {
      telegramLinkCode: input.code,
      telegramLinkExpiresAt: { gt: new Date() },
    },
  });
  if (!user) return { ok: false as const, error: "Invalid or expired link code." };
  await prisma.user.update({
    where: { id: user.id },
    data: {
      telegramChatId: String(input.chatId),
      telegramUsername: input.username ?? null,
      telegramLinkedAt: new Date(),
      telegramLinkCode: null,
      telegramLinkExpiresAt: null,
    },
  });
  await sendTelegramMessage({
    chatId: String(input.chatId),
    text: "MetalBasket linked. You will get scalp signals and basket updates here. Manage preferences in the app under Notifications / Telegram.",
  });
  return { ok: true as const, userId: user.id };
}

export async function sendTelegramMessage(input: {
  chatId: string;
  text: string;
}): Promise<{ sent: boolean; skipped?: string; messageId?: number }> {
  if (!telegramBotConfigured()) {
    console.info(`[metalbasket] telegram (dry-run) → ${input.chatId}: ${input.text.slice(0, 120)}`);
    return { sent: false, skipped: "TELEGRAM_BOT_TOKEN missing or dummy" };
  }
  const res = await fetch(`${botApiBase()}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: input.chatId,
      text: input.text,
      disable_web_page_preview: true,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    console.error(`[metalbasket] telegram send failed: ${res.status} ${body}`);
    return { sent: false, skipped: `http_${res.status}` };
  }
  const json = (await res.json()) as { result?: { message_id?: number } };
  return { sent: true, messageId: json.result?.message_id };
}

export async function notifyTelegram(input: {
  userId: string;
  type: string;
  severity: NotificationSeverity;
  title: string;
  body: string;
  link?: string | null;
}) {
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { telegramChatId: true },
  });
  if (!user?.telegramChatId) return null;
  const pref = await prisma.notificationPreference.findUnique({
    where: { userId_type: { userId: input.userId, type: input.type } },
  });
  const defaultsTelegram =
    TELEGRAM_EVENT_TYPES.has(input.type) ||
    input.type === "ACCOUNT_OFFLINE" ||
    input.type === "INSTANCE_DEGRADED" ||
    input.type === "ANNOUNCEMENT";
  const enabled = pref?.telegram ?? defaultsTelegram;
  if (!enabled) return null;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://127.0.0.1:3000";
  const text = [
    `MetalBasket · ${input.severity}`,
    input.title,
    input.body,
    input.link ? `${appUrl}${input.link}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const result = await sendTelegramMessage({ chatId: user.telegramChatId, text });
  if (result.sent || result.skipped) {
    await prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        severity: input.severity,
        title: input.title,
        body: input.body,
        link: input.link ?? null,
        channel: "TELEGRAM",
      },
    });
  }
  return result;
}

export function formatTradeEventMessage(input: {
  type: string;
  login: string;
  data?: Record<string, unknown> | null;
}): { title: string; body: string; severity: NotificationSeverity } | null {
  if (!TELEGRAM_EVENT_TYPES.has(input.type)) return null;
  const metal = String(input.data?.metal ?? input.data?.symbol ?? "");
  const pnl = input.data?.netPnl ?? input.data?.pnl;
  const score = input.data?.score ?? input.data?.signalScore;
  const direction = String(input.data?.direction ?? "");

  switch (input.type) {
    case "SIGNAL_SCORED":
      return {
        severity: "INFO",
        title: `Signal · ${metal || "metal"}`,
        body: `Login ${input.login}${direction ? ` ${direction}` : ""}${score != null ? ` · score ${score}` : ""}. Scalp candidate logged.`,
      };
    case "BASKET_OPENED":
      return {
        severity: "INFO",
        title: `Basket opened · ${metal || "metal"}`,
        body: `Login ${input.login}${direction ? ` ${direction}` : ""}. Entries started.`,
      };
    case "POSITION_FILLED":
    case "POSITION_ADDED":
      return {
        severity: "INFO",
        title: `${input.type === "POSITION_ADDED" ? "Add" : "Fill"} · ${metal || "metal"}`,
        body: `Login ${input.login}${direction ? ` ${direction}` : ""}.`,
      };
    case "BASKET_CLOSED":
      return {
        severity: "INFO",
        title: `Basket closed · ${metal || "metal"}`,
        body: `Login ${input.login}${pnl != null ? ` · P&L ${pnl}` : ""}.`,
      };
    case "GUARD_TRIPPED":
    case "HALTED":
      return {
        severity: "CRITICAL",
        title: `${input.type === "HALTED" ? "Halted" : "Guard"} · ${metal || "account"}`,
        body: `Login ${input.login}. ${String(input.data?.reason ?? "Safety guard fired.")}`,
      };
    case "ENTRY_BLOCKED":
      return {
        severity: "WARNING",
        title: `Entry blocked · ${metal || "metal"}`,
        body: `Login ${input.login}. ${String(input.data?.reason ?? "Blocked by risk or session rules.")}`,
      };
    default:
      return null;
  }
}

export async function dispatchTradeEventToTelegram(input: {
  tradingAccountId: string;
  type: string;
  data?: Record<string, unknown> | null;
}) {
  const account = await prisma.tradingAccount.findUnique({
    where: { id: input.tradingAccountId },
    select: { userId: true, mt5Login: true },
  });
  if (!account) return null;
  const formatted = formatTradeEventMessage({
    type: input.type,
    login: account.mt5Login,
    data: input.data,
  });
  if (!formatted) return null;
  return notifyTelegram({
    userId: account.userId,
    type: input.type,
    severity: formatted.severity,
    title: formatted.title,
    body: formatted.body,
    link: `/app/accounts/${input.tradingAccountId}`,
  });
}

/** One-time invite into the signals group (dashboard). Requires linked bot + active access. */
export async function createSignalsGroupInvite(userId: string): Promise<{
  ok: boolean;
  inviteLink?: string;
  expiresAt?: Date;
  error?: string;
  dryRun?: boolean;
}> {
  const { userAccessEntitled } = await import("./access-enforcement.js");
  const access = await userAccessEntitled(userId);
  if (!access.entitled) {
    return { ok: false, error: `Access not active (${access.reason ?? "denied"}). Renew to join the signals group.` };
  }
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.telegramChatId) {
    return { ok: false, error: "Link the Telegram bot first, then join the group." };
  }
  if (user.telegramInGroup) {
    return { ok: true, inviteLink: undefined, error: "Already in the signals group." };
  }
  const groupId = telegramSignalsGroupId();
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
  if (!groupId || !telegramBotConfigured()) {
    const fake = `https://t.me/+dry-run-invite-${userId.slice(-6)}`;
    await prisma.user.update({
      where: { id: userId },
      data: { telegramGroupInviteLink: fake, telegramGroupInviteExpiresAt: expiresAt },
    });
    console.info(`[metalbasket] telegram group invite (dry-run) for ${userId}: ${fake}`);
    return { ok: true, inviteLink: fake, expiresAt, dryRun: true };
  }
  const res = await fetch(`${botApiBase()}/createChatInviteLink`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: groupId,
      name: `mb-${userId.slice(0, 8)}`,
      member_limit: 1,
      expire_date: Math.floor(expiresAt.getTime() / 1000),
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    console.error(`[metalbasket] createChatInviteLink failed: ${res.status} ${body}`);
    return { ok: false, error: `Telegram invite failed (${res.status}).` };
  }
  const json = (await res.json()) as { result?: { invite_link?: string } };
  const inviteLink = json.result?.invite_link;
  if (!inviteLink) return { ok: false, error: "Telegram returned no invite link." };
  await prisma.user.update({
    where: { id: userId },
    data: { telegramGroupInviteLink: inviteLink, telegramGroupInviteExpiresAt: expiresAt },
  });
  await sendTelegramMessage({
    chatId: user.telegramChatId,
    text: `Your one-time MetalBasket signals group invite (expires in 1 hour):\n${inviteLink}`,
  });
  return { ok: true, inviteLink, expiresAt };
}

export async function markTelegramGroupJoined(userId: string) {
  return prisma.user.update({
    where: { id: userId },
    data: {
      telegramInGroup: true,
      telegramGroupJoinedAt: new Date(),
      telegramGroupKickedAt: null,
      telegramGroupInviteLink: null,
      telegramGroupInviteExpiresAt: null,
    },
  });
}

/** Ban then unban = kick from signals group. Dry-runs when token/group unset. */
export async function kickUserFromSignalsGroup(userId: string): Promise<{
  kicked: boolean;
  skipped?: string;
}> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.telegramChatId) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        telegramInGroup: false,
        telegramGroupInviteLink: null,
        telegramGroupInviteExpiresAt: null,
        telegramGroupKickedAt: new Date(),
      },
    }).catch(() => undefined);
    return { kicked: false, skipped: "no_telegram_chat" };
  }
  const groupId = telegramSignalsGroupId();
  if (!groupId || !telegramBotConfigured()) {
    console.info(`[metalbasket] telegram kick (dry-run) user=${userId} chat=${user.telegramChatId}`);
    await prisma.user.update({
      where: { id: userId },
      data: {
        telegramInGroup: false,
        telegramGroupKickedAt: new Date(),
        telegramGroupInviteLink: null,
        telegramGroupInviteExpiresAt: null,
      },
    });
    await sendTelegramMessage({
      chatId: user.telegramChatId,
      text: "Your MetalBasket access ended. You were removed from the signals group and the bot will not open new entries.",
    });
    return { kicked: true, skipped: "dry_run" };
  }
  const ban = await fetch(`${botApiBase()}/banChatMember`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: groupId, user_id: Number(user.telegramChatId) }),
  });
  if (!ban.ok) {
    const body = await ban.text();
    console.error(`[metalbasket] banChatMember failed: ${ban.status} ${body}`);
  }
  await fetch(`${botApiBase()}/unbanChatMember`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: groupId, user_id: Number(user.telegramChatId), only_if_banned: true }),
  }).catch(() => undefined);

  await prisma.user.update({
    where: { id: userId },
    data: {
      telegramInGroup: false,
      telegramGroupKickedAt: new Date(),
      telegramGroupInviteLink: null,
      telegramGroupInviteExpiresAt: null,
    },
  });
  await sendTelegramMessage({
    chatId: user.telegramChatId,
    text: "Your MetalBasket access ended. You were removed from the signals group and the bot will not open new entries.",
  });
  return { kicked: true };
}

export async function handleTelegramUpdate(update: {
  message?: {
    text?: string;
    chat?: { id?: number | string };
    from?: { username?: string };
  };
  chat_member?: {
    chat?: { id?: number | string };
    new_chat_member?: {
      status?: string;
      user?: { id?: number | string; username?: string };
    };
  };
}) {
  const groupId = telegramSignalsGroupId();
  const memberUpdate = update.chat_member;
  if (memberUpdate?.new_chat_member?.user?.id) {
    const chatId = String(memberUpdate.chat?.id ?? "");
    const memberId = String(memberUpdate.new_chat_member.user.id);
    const status = memberUpdate.new_chat_member.status ?? "";
    if (groupId && chatId === groupId) {
      const user = await prisma.user.findFirst({ where: { telegramChatId: memberId } });
      if (user) {
        if (status === "member" || status === "administrator") {
          await markTelegramGroupJoined(user.id);
          return { handled: true as const, groupJoined: true, userId: user.id };
        }
        if (status === "left" || status === "kicked") {
          await prisma.user.update({
            where: { id: user.id },
            data: { telegramInGroup: false, telegramGroupKickedAt: new Date() },
          });
          return { handled: true as const, groupJoined: false, userId: user.id };
        }
      }
    }
  }

  const text = update.message?.text?.trim() ?? "";
  const chatId = update.message?.chat?.id;
  if (!chatId || !text.startsWith("/start")) {
    return { handled: false as const };
  }
  const code = text.split(/\s+/)[1]?.trim();
  if (!code) {
    await sendTelegramMessage({
      chatId: String(chatId),
      text: "Open MetalBasket → Telegram, generate a link code, then tap Start again from that link.",
    });
    return { handled: true as const, linked: false };
  }
  const result = await confirmTelegramLink({
    code,
    chatId: String(chatId),
    username: update.message?.from?.username ?? null,
  });
  if (!result.ok) {
    await sendTelegramMessage({
      chatId: String(chatId),
      text: result.error,
    });
    return { handled: true as const, linked: false };
  }
  return { handled: true as const, linked: true, userId: result.userId };
}

/** Webhook secret comparison. Missing or dummy secrets fail closed. */
export function verifyTelegramWebhookSecret(header: string | null): boolean {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET ?? "";
  if (!expected || expected.includes("dummy")) return false;
  if (!header) return false;
  const left = createHash("sha256").update(header).digest();
  const right = createHash("sha256").update(expected).digest();
  return left.equals(right);
}

export async function loadDailyPnlCalendar(input: {
  userId: string;
  role: string;
  year: number;
  month: number; // 1-12
}) {
  const start = new Date(Date.UTC(input.year, input.month - 1, 1));
  const end = new Date(Date.UTC(input.year, input.month, 1));
  const accounts = await prisma.tradingAccount.findMany({
    where: input.role === "ADMIN" || input.role === "SUPPORT" ? {} : { userId: input.userId },
    select: { id: true, mt5Login: true },
  });
  const ids = accounts.map((a) => a.id);
  if (ids.length === 0) {
    return { year: input.year, month: input.month, days: [], sampleData: false, totals: { netPnl: 0, daysTraded: 0 } };
  }
  const stats = await prisma.dailyStat.findMany({
    where: {
      tradingAccountId: { in: ids },
      date: { gte: start, lt: end },
      metal: null,
    },
    orderBy: { date: "asc" },
  });
  const byDay = new Map<string, { netPnl: number; sampleData: boolean }>();
  for (const row of stats) {
    const key = row.date.toISOString().slice(0, 10);
    const prev = byDay.get(key) ?? { netPnl: 0, sampleData: false };
    byDay.set(key, {
      netPnl: prev.netPnl + Number(row.netPnl),
      sampleData: prev.sampleData || row.sampleData,
    });
  }
  const daysInMonth = new Date(Date.UTC(input.year, input.month, 0)).getUTCDate();
  const days = [];
  let netPnl = 0;
  let daysTraded = 0;
  let sampleData = false;
  for (let d = 1; d <= daysInMonth; d += 1) {
    const key = `${input.year}-${String(input.month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const hit = byDay.get(key);
    const value = hit?.netPnl ?? null;
    if (value != null && value !== 0) {
      netPnl += value;
      daysTraded += 1;
    }
    if (hit?.sampleData) sampleData = true;
    days.push({
      date: key,
      day: d,
      netPnl: value,
      sampleData: hit?.sampleData ?? false,
    });
  }
  return {
    year: input.year,
    month: input.month,
    days,
    sampleData,
    totals: { netPnl, daysTraded },
    accountLogins: accounts.map((a) => a.mt5Login),
  };
}
