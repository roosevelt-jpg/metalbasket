import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@metalbasket/db";
import { isStepUpFresh, type AppRole } from "@metalbasket/shared";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Nodemailer from "next-auth/providers/nodemailer";
import { authConfig } from "./auth.config";
import { mailFrom, sendSignInEmail } from "./server/mail";

export function googleSignInConfigured(): boolean {
  const id = process.env.GOOGLE_CLIENT_ID ?? "";
  const secret = process.env.GOOGLE_CLIENT_SECRET ?? "";
  return id.length > 0 && secret.length > 0 && !id.startsWith("dummy") && !secret.startsWith("dummy");
}

async function sendVerificationRequest(params: { identifier: string; url: string }) {
  await sendSignInEmail(params);
}

const providers = [
  Nodemailer({
    from: mailFrom(),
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
