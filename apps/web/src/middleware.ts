import { decideAccess, type AppRole } from "@metalbasket/shared";
import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "./auth.config";
import { securityHeaders } from "./lib/security-headers";

const { auth } = NextAuth(authConfig);

export default auth((request) => {
  const nonce = btoa(crypto.randomUUID()).replace(/[^a-zA-Z0-9]/g, "").slice(0, 24);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);

  const withHeaders = (response: NextResponse) => {
    for (const [key, value] of Object.entries(securityHeaders(nonce))) {
      response.headers.set(key, value);
    }
    return response;
  };

  const decision = decideAccess({
    pathname: request.nextUrl.pathname,
    role: (request.auth?.user?.role as AppRole | undefined) ?? null,
    totpEnabled: Boolean(request.auth?.user?.totpEnabled),
    twoFactorVerified: Boolean(request.auth?.user?.twoFactorVerified),
  });
  if (decision === "allow") {
    return withHeaders(NextResponse.next({ request: { headers: requestHeaders } }));
  }
  if (decision === "twoFactor") return withHeaders(NextResponse.redirect(new URL("/2fa", request.nextUrl)));
  if (decision === "forbidden") return withHeaders(NextResponse.redirect(new URL("/", request.nextUrl)));
  const login = new URL("/login", request.nextUrl);
  login.searchParams.set("callbackUrl", request.nextUrl.pathname);
  return withHeaders(NextResponse.redirect(login));
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
