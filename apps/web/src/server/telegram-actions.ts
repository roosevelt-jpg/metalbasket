"use server";

import { auth } from "@/auth";
import {
  createSignalsGroupInvite,
  createTelegramLinkCode,
  markTelegramGroupJoined,
  unlinkTelegram,
} from "@metalbasket/db";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function generateTelegramLinkAction() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  await createTelegramLinkCode(session.user.id);
  revalidatePath("/app/telegram");
  redirect("/app/telegram");
}

export async function unlinkTelegramAction() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  await unlinkTelegram(session.user.id);
  revalidatePath("/app/telegram");
  redirect("/app/telegram");
}

export async function joinSignalsGroupAction() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const result = await createSignalsGroupInvite(session.user.id);
  revalidatePath("/app/telegram");
  if (!result.ok) {
    redirect(`/app/telegram?error=${encodeURIComponent(result.error ?? "invite_failed")}`);
  }
  redirect("/app/telegram?group=invited");
}

export async function confirmJoinedGroupAction() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  await markTelegramGroupJoined(session.user.id);
  revalidatePath("/app/telegram");
  redirect("/app/telegram?group=joined");
}
