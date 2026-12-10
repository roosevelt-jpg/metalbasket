"use server";

import { auth } from "@/auth";
import {
  markNotificationsRead,
  openTicket,
  publishAnnouncement,
  replyTicket,
  resolveTicket,
  saveNotificationPreference,
} from "@metalbasket/db";
import type { Role } from "@metalbasket/db";
import { NOTIFICATION_TYPES } from "@metalbasket/db";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { allow, SUPPORT_LIMIT } from "./rate-limit";

async function actor() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  return { userId: session.user.id, role: session.user.role as Role, email: session.user.email };
}

function limitSupport(userId: string) {
  if (!allow(`support:${userId}`, SUPPORT_LIMIT.limit, SUPPORT_LIMIT.windowMs)) {
    throw new Error("Too many attempts, try again in 10 minutes");
  }
}

export async function markRead(formData: FormData) {
  const user = await actor();
  const id = String(formData.get("id") ?? "");
  await markNotificationsRead(user.userId, id || undefined);
  revalidatePath("/app/notifications");
}

export async function savePreference(formData: FormData) {
  const user = await actor();
  const type = String(formData.get("type") ?? "");
  if (!NOTIFICATION_TYPES.includes(type)) throw new Error("Unknown notification type.");
  await saveNotificationPreference({
    userId: user.userId,
    type,
    inApp: formData.get("inApp") === "on",
    email: formData.get("email") === "on",
    telegram: formData.get("telegram") === "on",
  });
  revalidatePath("/app/notifications");
}

export async function createTicket(formData: FormData) {
  const user = await actor();
  limitSupport(user.userId);
  const accountId = String(formData.get("tradingAccountId") ?? "");
  const ticket = await openTicket({
    actor: user,
    subject: String(formData.get("subject") ?? ""),
    category: String(formData.get("category") ?? "Other"),
    body: String(formData.get("body") ?? ""),
    tradingAccountId: accountId || undefined,
    attachDiagnostics: formData.get("attachDiagnostics") === "on",
  });
  redirect(`/app/support/${ticket.id}`);
}

export async function postTicketMessage(formData: FormData) {
  const user = await actor();
  limitSupport(user.userId);
  const ticketId = String(formData.get("ticketId") ?? "");
  await replyTicket({
    actor: user,
    ticketId,
    body: String(formData.get("body") ?? ""),
    internal: formData.get("internal") === "on",
  });
  revalidatePath(`/app/support/${ticketId}`);
  revalidatePath(`/admin/support/${ticketId}`);
}

export async function closeTicket(formData: FormData) {
  const user = await actor();
  const ticketId = String(formData.get("ticketId") ?? "");
  await resolveTicket({ actor: user, ticketId });
  revalidatePath(`/app/support/${ticketId}`);
  revalidatePath("/admin/support");
}

export async function createAnnouncement(formData: FormData) {
  const user = await actor();
  const severity = formData.get("severity");
  const audience = formData.get("audience");
  await publishAnnouncement({
    actorId: user.userId,
    actorRole: user.role,
    title: String(formData.get("title") ?? ""),
    body: String(formData.get("body") ?? ""),
    severity: severity === "WARNING" || severity === "CRITICAL" ? severity : "INFO",
    audience: audience === "LIVE" || audience === "DEMO" ? audience : "ALL",
    email: formData.get("email") === "on",
  });
  revalidatePath("/admin/announcements");
  revalidatePath("/app");
}
