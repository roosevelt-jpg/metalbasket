"use server";

import { auth } from "@/auth";
import { decideVerification, importIbCsv } from "@metalbasket/db";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (session.user.role !== "ADMIN" || !session.user.twoFactorVerified) {
    throw new Error("Admin step-up is required.");
  }
  return session.user;
}

export async function approveAccount(formData: FormData) {
  const admin = await requireAdmin();
  const accountId = String(formData.get("accountId") ?? "");
  const decision = formData.get("decision") === "reject" ? "reject" : "approve";
  const reason = String(formData.get("reason") ?? "");
  await decideVerification({
    accountId,
    actorId: admin.id,
    actorRole: admin.role,
    decision,
    reason,
  });
  revalidatePath("/admin/verifications");
}

export async function uploadIbCsv(formData: FormData) {
  const admin = await requireAdmin();
  const file = formData.get("file");
  const loginColumn = String(formData.get("loginColumn") ?? "login");
  const serverColumn = String(formData.get("serverColumn") ?? "");
  if (!(file instanceof File)) throw new Error("Choose a CSV file.");
  if (file.size > 5 * 1024 * 1024) throw new Error("CSV files are limited to 5 MB.");
  const csv = await file.text();
  await importIbCsv({
    actorId: admin.id,
    fileName: file.name || "upload.csv",
    csv,
    loginColumn,
    serverColumn: serverColumn || undefined,
  });
  revalidatePath("/admin/ib-imports");
}
