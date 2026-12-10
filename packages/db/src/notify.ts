import { linkState } from "@metalbasket/shared";
import type { NotificationSeverity, Role } from "@prisma/client";
import type { Actor } from "./access.js";
import { prisma } from "./index.js";

export const OFFLINE_COOLDOWN_MS = 6 * 60 * 60 * 1000;

const DEFAULTS: Record<string, { inApp: boolean; email: boolean; telegram: boolean }> = {
  ACCOUNT_OFFLINE: { inApp: true, email: true, telegram: true },
  BACK_ONLINE: { inApp: true, email: false, telegram: false },
  BASKET_CLOSED: { inApp: false, email: false, telegram: true },
  BASKET_OPENED: { inApp: false, email: false, telegram: true },
  SIGNAL_SCORED: { inApp: false, email: false, telegram: true },
  POSITION_FILLED: { inApp: false, email: false, telegram: true },
  POSITION_ADDED: { inApp: false, email: false, telegram: true },
  GUARD_TRIPPED: { inApp: true, email: true, telegram: true },
  HALTED: { inApp: true, email: true, telegram: true },
  ENTRY_BLOCKED: { inApp: false, email: false, telegram: true },
  TICKET_REPLY: { inApp: true, email: true, telegram: false },
  ANNOUNCEMENT: { inApp: true, email: false, telegram: true },
  INSTANCE_DEGRADED: { inApp: true, email: true, telegram: true },
  HOSTING_GRACE_REMINDER: { inApp: true, email: true, telegram: false },
};

export const NOTIFICATION_TYPES = Object.keys(DEFAULTS);

const PASSWORDISH = /(?:password|passwd|investor)\s*[:=]/i;

function missingRow(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2003";
}

function assertNoPassword(body: string) {
  if (PASSWORDISH.test(body)) throw new Error("Don't paste a password into a ticket.");
}

function staff(role: Role) {
  return role === "ADMIN" || role === "SUPPORT";
}

export async function notify(input: {
  userId: string;
  type: string;
  severity: NotificationSeverity;
  title: string;
  body: string;
  link?: string | null;
}) {
  const saved = await prisma.notificationPreference.findUnique({
    where: { userId_type: { userId: input.userId, type: input.type } },
  });
  const pref = saved ?? DEFAULTS[input.type] ?? { inApp: true, email: false, telegram: false };
  const rows = [];
  if (pref.inApp) {
    rows.push(
      await prisma.notification.create({
        data: { ...input, link: input.link ?? null, channel: "IN_APP" },
      }),
    );
  }
  if (pref.email) {
    const user = await prisma.user.findUnique({ where: { id: input.userId }, select: { email: true } });
    console.info(`[metalbasket] email ${input.type} to ${user?.email ?? input.userId}: ${input.title}`);
    rows.push(
      await prisma.notification.create({
        data: { ...input, link: input.link ?? null, channel: "EMAIL" },
      }),
    );
  }
  if (pref.telegram) {
    const { notifyTelegram } = await import("./telegram.js");
    await notifyTelegram(input);
  }
  return rows;
}

export async function detectOfflineAccounts(now = new Date()) {
  const accounts = await prisma.tradingAccount.findMany({
    where: { device: { status: "PAIRED" } },
    include: { accountStatus: true, device: true },
  });
  let sent = 0;
  for (const account of accounts) {
    const seen = account.accountStatus?.lastSeenAt ?? account.device?.lastSeenAt ?? null;
    const link = `/app/accounts/${account.id}`;
    const state = linkState(seen, now);
    const sample = account.accountStatus?.sampleData ? "Sample data. " : "";
    if (state === "OFFLINE") {
      const recent = await prisma.notification.findFirst({
        where: {
          userId: account.userId,
          type: "ACCOUNT_OFFLINE",
          link,
          createdAt: { gt: new Date(now.getTime() - OFFLINE_COOLDOWN_MS) },
        },
      });
      if (recent) continue;
      await notify({
        userId: account.userId,
        type: "ACCOUNT_OFFLINE",
        severity: "WARNING",
        title: "Account offline",
        body: `${sample}No heartbeat for login ${account.mt5Login}. This alert is sent at most once every 6 hours.`,
        link,
      });
      sent += 1;
      continue;
    }
    if (state === "ONLINE") {
      const offline = await prisma.notification.findFirst({
        where: { userId: account.userId, type: "ACCOUNT_OFFLINE", link },
        orderBy: { createdAt: "desc" },
      });
      if (!offline) continue;
      const back = await prisma.notification.findFirst({
        where: { userId: account.userId, type: "BACK_ONLINE", link, createdAt: { gt: offline.createdAt } },
      });
      if (back) continue;
      await notify({
        userId: account.userId,
        type: "BACK_ONLINE",
        severity: "INFO",
        title: "Back online",
        body: `${sample}Login ${account.mt5Login} sent a heartbeat.`,
        link,
      });
      sent += 1;
    }
  }
  return sent;
}

export async function saveNotificationPreference(input: {
  userId: string;
  type: string;
  inApp: boolean;
  email: boolean;
  telegram?: boolean;
}) {
  if (!NOTIFICATION_TYPES.includes(input.type)) throw new Error("Unknown notification type.");
  const telegram = input.telegram ?? DEFAULTS[input.type]?.telegram ?? false;
  return prisma.notificationPreference.upsert({
    where: { userId_type: { userId: input.userId, type: input.type } },
    create: {
      userId: input.userId,
      type: input.type,
      inApp: input.inApp,
      email: input.email,
      telegram,
    },
    update: { inApp: input.inApp, email: input.email, telegram },
  });
}

export async function markNotificationsRead(userId: string, id?: string) {
  await prisma.notification.updateMany({
    where: { userId, channel: "IN_APP", readAt: null, ...(id ? { id } : {}) },
    data: { readAt: new Date() },
  });
}

export async function openTicket(input: {
  actor: Actor;
  subject: string;
  category: string;
  body: string;
  tradingAccountId?: string;
  attachDiagnostics?: boolean;
}) {
  assertNoPassword(input.body);
  const subject = input.subject.trim();
  const body = input.body.trim();
  if (!subject || !body) throw new Error("Subject and message are required.");
  let diagnostics = "";
  if (input.attachDiagnostics && input.tradingAccountId) {
    const account = await prisma.tradingAccount.findFirst({
      where: { id: input.tradingAccountId, userId: input.actor.userId },
      include: { accountStatus: true, device: true },
    });
    if (account) {
      diagnostics = `\n\nDiagnostics: EA ${account.device?.eaVersion ?? "unknown"}, state ${account.accountStatus?.guardState ?? "unknown"}, last error ${account.accountStatus?.lastError ?? "none"}.`;
    }
  }
  const ticket = await prisma.supportTicket.create({
    data: {
      userId: input.actor.userId,
      tradingAccountId: input.tradingAccountId || null,
      subject,
      category: input.category || "Other",
      messages: { create: { authorId: input.actor.userId, body: `${body}${diagnostics}` } },
    },
  });
  return ticket;
}

export async function loadTicket(actor: Actor, ticketId: string) {
  const ticket = await prisma.supportTicket.findUnique({
    where: { id: ticketId },
    include: { messages: { orderBy: { createdAt: "asc" }, include: { author: { select: { email: true, role: true } } } } },
  });
  if (!ticket) return null;
  if (!staff(actor.role) && ticket.userId !== actor.userId) return null;
  return {
    ...ticket,
    messages: staff(actor.role) ? ticket.messages : ticket.messages.filter((message) => !message.internal),
  };
}

export async function replyTicket(input: { actor: Actor; ticketId: string; body: string; internal?: boolean }) {
  assertNoPassword(input.body);
  const body = input.body.trim();
  if (!body) throw new Error("Message is required.");
  const ticket = await prisma.supportTicket.findUnique({ where: { id: input.ticketId } });
  if (!ticket) throw new Error("Ticket not found.");
  const isStaff = staff(input.actor.role);
  if (!isStaff && ticket.userId !== input.actor.userId) throw new Error("Ticket not found.");
  if (input.internal && !isStaff) throw new Error("Internal notes are for staff.");
  const message = await prisma.ticketMessage.create({
    data: { ticketId: ticket.id, authorId: input.actor.userId, body, internal: Boolean(input.internal) },
  });
  const status = input.internal ? ticket.status : isStaff ? "WAITING_ON_USER" : "OPEN";
  await prisma.supportTicket.update({ where: { id: ticket.id }, data: { status } });
  if (isStaff && !input.internal) {
    await notify({
      userId: ticket.userId,
      type: "TICKET_REPLY",
      severity: "INFO",
      title: "Support replied",
      body: ticket.subject,
      link: `/app/support/${ticket.id}`,
    });
  }
  return message;
}

export async function resolveTicket(input: { actor: Actor; ticketId: string }) {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: input.ticketId } });
  if (!ticket) throw new Error("Ticket not found.");
  if (!staff(input.actor.role) && ticket.userId !== input.actor.userId) throw new Error("Ticket not found.");
  return prisma.supportTicket.update({ where: { id: ticket.id }, data: { status: "RESOLVED" } });
}

export async function publishAnnouncement(input: {
  actorId: string;
  actorRole: Role;
  title: string;
  body: string;
  severity: NotificationSeverity;
  audience: "ALL" | "LIVE" | "DEMO";
  email?: boolean;
}) {
  if (input.actorRole !== "ADMIN") throw new Error("Only an admin can publish an announcement.");
  const announcement = await prisma.announcement.create({
    data: {
      title: input.title.trim(),
      body: input.body.trim(),
      severity: input.severity,
      audience: input.audience,
      startsAt: new Date(),
      createdById: input.actorId,
    },
  });
  const users = await prisma.user.findMany({
    where:
      input.audience === "ALL"
        ? { status: { not: "SUSPENDED" } }
        : { tradingAccounts: { some: { accountType: input.audience } }, status: { not: "SUSPENDED" } },
    select: { id: true },
  });
  for (const user of users) {
    try {
      await notify({
        userId: user.id,
        type: "ANNOUNCEMENT",
        severity: input.severity,
        title: announcement.title,
        body: announcement.body,
        link: "/app/notifications",
      });
    } catch (error) {
      if (!missingRow(error)) throw error;
      continue;
    }
    if (input.email) {
      const record = await prisma.user.findUnique({ where: { id: user.id }, select: { email: true } });
      if (record) console.info(`[metalbasket] email ANNOUNCEMENT to ${record.email}: ${announcement.title}`);
    }
  }
  return announcement;
}
