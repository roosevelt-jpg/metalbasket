import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "./index.js";
import { detectOfflineAccounts, loadTicket, openTicket, publishAnnouncement, replyTicket } from "./notify.js";

const started = new Date();

describe("notifications and tickets", () => {
  afterAll(async () => {
    await prisma.notification.deleteMany({
      where: { type: "ANNOUNCEMENT", createdAt: { gte: started } },
    });
    await prisma.announcement.deleteMany({ where: { title: { startsWith: "Test announcement" } } });
    const leftovers = await prisma.user.findMany({
      where: { email: { startsWith: "notify-test-" } },
      select: { id: true },
    });
    const ids = leftovers.map((user) => user.id);
    if (ids.length > 0) {
      await prisma.ticketMessage.deleteMany({
        where: { OR: [{ authorId: { in: ids } }, { ticket: { userId: { in: ids } } }] },
      });
      await prisma.supportTicket.deleteMany({ where: { userId: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
    await prisma.$disconnect();
  });

  it("sends an offline alert once per 6 hours, then a back-online notice", async () => {
    const email = `notify-test-offline-${Date.now()}@metalbasket.example`;
    const user = await prisma.user.create({
      data: { email, role: "USER", status: "ACTIVE", country: "AE" },
    });
    const account = await prisma.tradingAccount.create({
      data: {
        userId: user.id,
        broker: "PU_PRIME",
        brokerName: "PU Prime",
        mt5Login: `9${Date.now().toString().slice(-7)}`,
        mt5Server: "PUPrime-Demo",
        accountType: "DEMO",
        currency: "USD",
        accessPath: "REFERRAL",
        device: { create: { status: "PAIRED" } },
        accountStatus: { create: { lastSeenAt: new Date(Date.now() - 10 * 60 * 1000), sampleData: true } },
      },
    });
    const first = await detectOfflineAccounts();
    const second = await detectOfflineAccounts();
    const offline = await prisma.notification.count({
      where: { userId: user.id, type: "ACCOUNT_OFFLINE", channel: "IN_APP" },
    });
    expect(first).toBeGreaterThan(0);
    expect(second).toBe(0);
    expect(offline).toBe(1);
    const note = await prisma.notification.findFirst({
      where: { userId: user.id, type: "ACCOUNT_OFFLINE", channel: "IN_APP" },
    });
    expect(note?.body).toContain("Sample data.");

    await prisma.accountStatus.update({
      where: { tradingAccountId: account.id },
      data: { lastSeenAt: new Date() },
    });
    await detectOfflineAccounts();
    const back = await prisma.notification.findFirst({
      where: { userId: user.id, type: "BACK_ONLINE", channel: "IN_APP" },
    });
    expect(back?.title).toBe("Back online");
    const emailRow = await prisma.notification.findFirst({
      where: { userId: user.id, type: "BACK_ONLINE", channel: "EMAIL" },
    });
    expect(emailRow).toBeNull();
  });

  it("hides internal notes and notifies the user of a public reply", async () => {
    const email = `notify-test-ticket-${Date.now()}@metalbasket.example`;
    const user = await prisma.user.create({
      data: { email, role: "USER", status: "ACTIVE", country: "AE" },
    });
    const admin = await prisma.user.findUniqueOrThrow({ where: { email: "admin@metalbasket.example" } });
    const ticket = await openTicket({
      actor: { userId: user.id, role: "USER" },
      subject: "Sample terminal",
      category: "Setup",
      body: "The sample EA shows offline.",
    });
    await expect(
      openTicket({
        actor: { userId: user.id, role: "USER" },
        subject: "Bad",
        category: "Other",
        body: "password: hunter2",
      }),
    ).rejects.toThrow(/password/);
    await replyTicket({
      actor: { userId: admin.id, role: "ADMIN" },
      ticketId: ticket.id,
      body: "We see the sample terminal. No live trade was placed.",
    });
    await replyTicket({
      actor: { userId: admin.id, role: "ADMIN" },
      ticketId: ticket.id,
      body: "Internal: sample note for staff.",
      internal: true,
    });
    const view = await loadTicket({ userId: user.id, role: "USER" }, ticket.id);
    expect(view?.status).toBe("WAITING_ON_USER");
    expect(view?.messages.map((message) => message.body)).toEqual([
      "The sample EA shows offline.",
      "We see the sample terminal. No live trade was placed.",
    ]);
    const reply = await prisma.notification.findFirst({
      where: { userId: user.id, type: "TICKET_REPLY", channel: "IN_APP" },
    });
    expect(reply?.link).toBe(`/app/support/${ticket.id}`);
  });

  it("publishes an announcement to demo accounts", async () => {
    const admin = await prisma.user.findUniqueOrThrow({ where: { email: "admin@metalbasket.example" } });
    const email = `notify-test-demo-${Date.now()}@metalbasket.example`;
    const user = await prisma.user.create({
      data: {
        email,
        role: "USER",
        status: "ACTIVE",
        country: "AE",
        tradingAccounts: {
          create: {
            broker: "PU_PRIME",
            brokerName: "PU Prime",
            mt5Login: `8${Date.now().toString().slice(-7)}`,
            mt5Server: "PUPrime-Demo",
            accountType: "DEMO",
            currency: "USD",
            accessPath: "REFERRAL",
          },
        },
      },
    });
    await publishAnnouncement({
      actorId: admin.id,
      actorRole: "ADMIN",
      title: "Test announcement sample",
      body: "Sample notice. Past results do not guarantee future results.",
      severity: "INFO",
      audience: "DEMO",
    });
    const row = await prisma.notification.findFirst({
      where: { userId: user.id, type: "ANNOUNCEMENT", channel: "IN_APP" },
    });
    expect(row?.title).toBe("Test announcement sample");
  });
});
