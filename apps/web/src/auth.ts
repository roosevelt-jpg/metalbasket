import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@metalbasket/db";
import { isStepUpFresh, type AppRole } from "@metalbasket/shared";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Nodemailer from "next-auth/providers/nodemailer";
import { authConfig } from "./auth.config";

export function googleSignInConfigured(): boolean {
  const id = process.env.GOOGLE_CLIENT_ID ?? "";
  const secret = process.env.GOOGLE_CLIENT_SECRET ?? "";
  return id.length > 0 && secret.length > 0 && !id.startsWith("dummy") && !secret.startsWith("dummy");
}

async function sendVerificationRequest(params: { identifier: string; url: string }) {
  const apiKey = process.env.RESEND_API_KEY ?? "";
  const useConsole = process.env.EMAIL_TRANSPORT === "console" || apiKey.includes("dummy") || apiKey.length === 0;
  if (useConsole) {
    console.info(`[metalbasket] sign-in link for ${params.identifier}: ${params.url}`);
    return;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: params.identifier,
      subject: "Your MetalBasket sign-in link",
      text: `Sign in to MetalBasket:\n${params.url}\n\nThis link expires soon. If you did not ask for it, ignore this email.`,
    }),
  });
  if (!response.ok) {
    throw new Error(`Email provider returned ${response.status}`);
  }
}

const providers = [
  Nodemailer({
    from: process.env.EMAIL_FROM ?? "MetalBasket <noreply@example.com>",
    server: { jsonTransport: true },
    sendVerificationRequest,
  }),
  ...(googleSignInConfigured()
    ? [
        Google({
          clientId: process.env.GOOGLE_CLIENT_ID ?? "",
          clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        }),
      ]
    : []),
];

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  providers,
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, trigger }) {
      if (user) {
        const role = (user.role ?? "USER") as AppRole;
        const totpEnabled = Boolean(user.totpEnabled);
        token.role = role;
        token.totpEnabled = totpEnabled;
        token.twoFactorVerified = !totpEnabled;
      }
      if (trigger === "update" && token.sub) {
        const grant = await prisma.stepUpGrant.findFirst({
          where: { userId: token.sub, expiresAt: { gt: new Date() } },
          orderBy: { verifiedAt: "desc" },
        });
        token.twoFactorVerified = Boolean(grant && isStepUpFresh(grant.verifiedAt));
      }
      return token;
    },
  },
});
