import type { DefaultSession } from "next-auth";
import type { AppRole } from "@metalbasket/shared";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: AppRole;
      totpEnabled: boolean;
      twoFactorVerified: boolean;
    } & DefaultSession["user"];
  }

  interface User {
    role?: AppRole;
    totpEnabled?: boolean;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    role?: AppRole;
    totpEnabled?: boolean;
    twoFactorVerified?: boolean;
  }
}
