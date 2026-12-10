"use server";

import { auth } from "@/auth";
import { createTelegramLinkCode, unlinkTelegram } from "@metalbasket/db";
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
