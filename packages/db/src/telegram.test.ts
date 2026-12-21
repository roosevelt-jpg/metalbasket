import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "./index.js";
import {
  confirmTelegramLink,
  createTelegramLinkCode,
  dispatchTradeEventToTelegram,
  formatTradeEventMessage,
  handleTelegramUpdate,
  loadDailyPnlCalendar,
  unlinkTelegram,
  verifyTelegramWebhookSecret,
} from "./telegram.js";

const started = new Date();

describe("telegram + daily pnl calendar", () => {
  afterAll(async () => {
    const leftovers = await prisma.user.findMany({
      where: { email: { startsWith: "telegram-test-" } },
      select: { id: true },
    });
    const ids = leftovers.map((user) => user.id);
    if (ids.length > 0) {
      await prisma.notification.deleteMany({ where: { userId: { in: ids } } });
      await prisma.notificationPreference.deleteMany({ where: { userId: { in: ids } } });
      await prisma.dailyStat.deleteMany({ where: { tradingAccount: { userId: { in: ids } } } });
      await prisma.tradingAccount.deleteMany({ where: { userId: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
    await prisma.notification.deleteMany({
      where: { channel: "TELEGRAM", createdAt: { gte: started } },
    });
    await prisma.$disconnect();
  });

  it("formats scalp trade events for Telegram", () => {
    const signal = formatTradeEventMessage({
      type: "SIGNAL_SCORED",
      login: "12345",
      data: { metal: "XAU", direction: "BUY", score: 82 },
    });
    expect(signal?.title).toContain("Signal");
    expect(signal?.body).toContain("score 82");
    expect(formatTradeEventMessage({ type: "HEARTBEAT", login: "1" })).toBeNull();
  });

  it("links via deep-link code and unlinks", async () => {
    const email = `telegram-test-link-${Date.now()}@metalbasket.example`;
    const user = await prisma.user.create({
      data: { email, role: "USER", status: "ACTIVE", country: "AE" },
    });
    const { code } = await createTelegramLinkCode(user.id);
    const linked = await confirmTelegramLink({
      code,
      chatId: "90001",
      username: "scalper_ae",
    });
    expect(linked.ok).toBe(true);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after.telegramChatId).toBe("90001");
    expect(after.telegramUsername).toBe("scalper_ae");
    expect(after.telegramLinkCode).toBeNull();

    await unlinkTelegram(user.id);
    const cleared = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(cleared.telegramChatId).toBeNull();
  });

  it("handles /start CODE webhook updates", async () => {
    const email = `telegram-test-hook-${Date.now()}@metalbasket.example`;
    const user = await prisma.user.create({
      data: { email, role: "USER", status: "ACTIVE", country: "AE" },
    });
    const { code } = await createTelegramLinkCode(user.id);
    const result = await handleTelegramUpdate({
      message: {
        text: `/start ${code}`,
        chat: { id: 90002 },
        from: { username: "hook_user" },
      },
    });
    expect(result.handled).toBe(true);
    expect(result).toMatchObject({ linked: true, userId: user.id });
  });

  it("dry-runs telegram dispatch for a basket close when linked", async () => {
    process.env.TELEGRAM_BOT_TOKEN = "dummy";
    const email = `telegram-test-dispatch-${Date.now()}@metalbasket.example`;
    const user = await prisma.user.create({
      data: {
        email,
        role: "USER",
        status: "ACTIVE",
        country: "AE",
        telegramChatId: `chat-${Date.now()}`,
        telegramLinkedAt: new Date(),
      },
    });
    const account = await prisma.tradingAccount.create({
      data: {
        userId: user.id,
        broker: "PU_PRIME",
        brokerName: "PU Prime",
        mt5Login: `8${Date.now().toString().slice(-7)}`,
        mt5Server: "PUPrime-Demo",
        accountType: "DEMO",
        currency: "USD",
        accessPath: "REFERRAL",
      },
    });
    const result = await dispatchTradeEventToTelegram({
      tradingAccountId: account.id,
      type: "BASKET_CLOSED",
      data: { metal: "XAU", netPnl: 12.5 },
    });
    expect(result?.skipped).toMatch(/dummy|missing/i);
    const row = await prisma.notification.findFirst({
      where: { userId: user.id, type: "BASKET_CLOSED", channel: "TELEGRAM" },
    });
    expect(row?.title).toContain("Basket closed");
  });

  it("loads a daily P&L calendar from DailyStat rows", async () => {
    const email = `telegram-test-cal-${Date.now()}@metalbasket.example`;
    const user = await prisma.user.create({
      data: { email, role: "USER", status: "ACTIVE", country: "AE" },
    });
    const account = await prisma.tradingAccount.create({
      data: {
        userId: user.id,
        broker: "PU_PRIME",
        brokerName: "PU Prime",
        mt5Login: `7${Date.now().toString().slice(-7)}`,
        mt5Server: "PUPrime-Demo",
        accountType: "DEMO",
        currency: "USD",
        accessPath: "REFERRAL",
      },
    });
    const year = 2026;
    const month = 12;
    await prisma.dailyStat.create({
      data: {
        tradingAccountId: account.id,
        date: new Date(Date.UTC(year, month - 1, 5)),
        metal: null,
        cycles: 2,
        wins: 1,
        losses: 1,
        netPnl: "25.50",
        maxDrawdownPct: "0.5",
        newsBlockedMinutes: 0,
        grossProfit: "30",
        grossLoss: "4.5",
        startEquity: "10000",
        endEquity: "10025.50",
        netDeposits: "0",
        sampleData: true,
      },
    });
    await prisma.dailyStat.create({
      data: {
        tradingAccountId: account.id,
        date: new Date(Date.UTC(year, month - 1, 6)),
        metal: null,
        cycles: 1,
        wins: 0,
        losses: 1,
        netPnl: "-8.00",
        maxDrawdownPct: "0.2",
        newsBlockedMinutes: 0,
        grossProfit: "0",
        grossLoss: "8",
        startEquity: "10025.50",
        endEquity: "10017.50",
        netDeposits: "0",
        sampleData: true,
      },
    });
    const calendar = await loadDailyPnlCalendar({
      userId: user.id,
      role: "USER",
      year,
      month,
    });
    expect(calendar.days).toHaveLength(31);
    const day5 = calendar.days.find((d) => d.day === 5);
    const day6 = calendar.days.find((d) => d.day === 6);
    expect(day5?.netPnl).toBe(25.5);
    expect(day6?.netPnl).toBe(-8);
    expect(calendar.totals.daysTraded).toBe(2);
    expect(calendar.totals.netPnl).toBeCloseTo(17.5);
    expect(calendar.sampleData).toBe(true);
  });

  it("rejects webhook calls when the secret is unset, dummy, or mismatched", () => {
    const prev = process.env.TELEGRAM_WEBHOOK_SECRET;
    delete process.env.TELEGRAM_WEBHOOK_SECRET;
    expect(verifyTelegramWebhookSecret(null)).toBe(false);
    expect(verifyTelegramWebhookSecret("anything")).toBe(false);
    process.env.TELEGRAM_WEBHOOK_SECRET = "dummy";
    expect(verifyTelegramWebhookSecret("anything")).toBe(false);
    process.env.TELEGRAM_WEBHOOK_SECRET = "prod-secret-value";
    expect(verifyTelegramWebhookSecret(null)).toBe(false);
    expect(verifyTelegramWebhookSecret("wrong-secret")).toBe(false);
    expect(verifyTelegramWebhookSecret("prod-secret-value")).toBe(true);
    if (prev === undefined) delete process.env.TELEGRAM_WEBHOOK_SECRET;
    else process.env.TELEGRAM_WEBHOOK_SECRET = prev;
  });
});
