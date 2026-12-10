import { decideAccess, type AppRole } from "@metalbasket/shared";
import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "./auth.config";

const { auth } = NextAuth(authConfig);

export default auth((request) => {
  const decision = decideAccess({
    pathname: request.nextUrl.pathname,
    role: (request.auth?.user?.role as AppRole | undefined) ?? null,
    totpEnabled: Boolean(request.auth?.user?.totpEnabled),
    twoFactorVerified: Boolean(request.auth?.user?.twoFactorVerified),
  });
  if (decision === "allow") return NextResponse.next();
  if (decision === "twoFactor") return NextResponse.redirect(new URL("/2fa", request.nextUrl));
  if (decision === "forbidden") return NextResponse.redirect(new URL("/", request.nextUrl));
  const login = new URL("/login", request.nextUrl);
  login.searchParams.set("callbackUrl", request.nextUrl.pathname);
  return NextResponse.redirect(login);
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
