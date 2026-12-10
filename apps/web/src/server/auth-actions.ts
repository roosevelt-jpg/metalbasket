"use server";

import { prisma } from "@metalbasket/db";
import { decryptString } from "@metalbasket/shared/crypto";
import { headers } from "next/headers";
import { createHash } from "node:crypto";
import { Secret, TOTP } from "otpauth";
import { z } from "zod";
import { signIn } from "@/auth";
import { auth } from "@/auth";
import { allow, AUTH_LIMIT } from "./rate-limit";

const emailSchema = z.string().trim().email();

function rethrowRedirect(error: unknown): void {
  if (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    String((error as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")
  ) {
    throw error;
  }
}

export async function startGoogleSignIn() {
  await signIn("google", { redirectTo: "/onboarding" });
}

export async function sendMagicLink(email: string): Promise<{ ok: false; error: string } | undefined> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return { ok: false, error: "Enter a valid email." };
  if (!allow(`signin:${parsed.data.toLowerCase()}`, AUTH_LIMIT.limit, AUTH_LIMIT.windowMs)) {
    return { ok: false, error: "Too many attempts, try again in 10 minutes" };
  }
  try {
    await signIn("nodemailer", { email: parsed.data, redirectTo: "/onboarding" });
  } catch (error) {
    rethrowRedirect(error);
    return { ok: false, error: "The sign-in email could not be sent." };
  }
}

const signupSchema = z.object({
  email: emailSchema,
  country: z.string().length(2),
  terms: z.literal(true),
  privacy: z.literal(true),
  risk: z.literal(true),
  referral: z.literal(true),
});

export async function signUp(input: {
  email: string;
  country: string;
  terms: boolean;
  privacy: boolean;
  risk: boolean;
  referral: boolean;
}): Promise<{ ok: false; error: string; blocked?: boolean } | undefined> {
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Accept each document and choose a country." };
  const email = parsed.data.email.toLowerCase();
  if (!allow(`signup:${email}`, AUTH_LIMIT.limit, AUTH_LIMIT.windowMs)) {
    return { ok: false, error: "Too many attempts, try again in 10 minutes" };
  }
  const blockedSetting = await prisma.appSetting.findUnique({ where: { key: "BLOCKED_COUNTRIES" } });
  const blocked = Array.isArray(blockedSetting?.value) ? blockedSetting.value.map(String) : [];
  if (blocked.includes(parsed.data.country)) {
    await prisma.blockedSignupAttempt.create({
      data: {
        email,
        country: parsed.data.country,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    return {
      ok: false,
      blocked: true,
      error: "MetalBasket is not available in the country you selected.",
    };
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return { ok: false, error: "An account with this email already exists. Sign in instead." };
  const headerList = await headers();
  const ip = headerList.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const user = await prisma.user.create({
    data: { email, country: parsed.data.country, status: "ONBOARDING", role: "USER" },
  });
  const version = "2026-12-10";
  await prisma.consentRecord.createMany({
    data: (["TERMS", "PRIVACY", "RISK", "REFERRAL_DISCLOSURE"] as const).map((kind) => ({
      userId: user.id,
      kind,
      version,
      ip,
    })),
  });
  try {
    await signIn("nodemailer", { email, redirectTo: "/onboarding" });
  } catch (error) {
    rethrowRedirect(error);
    return { ok: false, error: "The sign-in email could not be sent." };
  }
}

export async function verifySecondFactor(input: {
  code: string;
  recovery: boolean;
}): Promise<{ ok: true } | { ok: false; error: string; shake?: boolean }> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Sign in first." };
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user?.totpEnabled || !user.totpSecretEnc) {
    return { ok: false, error: "Two-factor authentication is not turned on for this account." };
  }
  if (user.totpLockedUntil && user.totpLockedUntil.getTime() > Date.now()) {
    return { ok: false, error: "Too many attempts. Try again in 15 minutes." };
  }
  const code = input.code.trim();
  let valid = false;
  if (input.recovery) {
    const hash = createHash("sha256").update(code).digest("hex");
    valid = user.recoveryCodeHashes.includes(hash);
    if (valid) {
      await prisma.user.update({
        where: { id: user.id },
        data: { recoveryCodeHashes: { set: user.recoveryCodeHashes.filter((item: string) => item !== hash) } },
      });
    }
  } else if (/^\d{6}$/.test(code)) {
    const secret = decryptString(user.totpSecretEnc);
    const totp = new TOTP({ secret: Secret.fromBase32(secret), algorithm: "SHA1", digits: 6, period: 30 });
    valid = totp.validate({ token: code, window: 1 }) !== null;
  }
  if (!valid) {
    const attempts = user.totpFailedAttempts + 1;
    const locked = attempts >= 5;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        totpFailedAttempts: locked ? 0 : attempts,
        totpLockedUntil: locked ? new Date(Date.now() + 15 * 60 * 1000) : null,
      },
    });
    return {
      ok: false,
      shake: true,
      error: locked ? "Too many attempts. Try again in 15 minutes." : "That code is not valid.",
    };
  }
  const now = new Date();
  await prisma.user.update({
    where: { id: user.id },
    data: { totpFailedAttempts: 0, totpLockedUntil: null },
  });
  await prisma.stepUpGrant.create({
    data: {
      userId: user.id,
      method: input.recovery ? "RECOVERY" : "TOTP",
      verifiedAt: now,
      expiresAt: new Date(now.getTime() + 5 * 60 * 1000),
    },
  });
  return { ok: true };
}
