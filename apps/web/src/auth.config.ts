import type { NextAuthConfig } from "next-auth";
import type { AppRole } from "@metalbasket/shared";

export const authConfig = {
  trustHost: true,
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 },
  pages: {
    signIn: "/login",
    verifyRequest: "/verify",
    error: "/login",
  },
  providers: [],
  callbacks: {
    jwt({ token }) {
      return token;
    },
    session({ session, token }) {
      session.user.id = token.sub ?? "";
      session.user.role = (token.role as AppRole | undefined) ?? "USER";
      session.user.totpEnabled = Boolean(token.totpEnabled);
      session.user.twoFactorVerified = Boolean(token.twoFactorVerified);
      return session;
    },
  },
} satisfies NextAuthConfig;
