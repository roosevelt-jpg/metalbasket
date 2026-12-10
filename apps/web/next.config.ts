import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  transpilePackages: ["@metalbasket/ui", "@metalbasket/shared", "@metalbasket/emails"],
  serverExternalPackages: ["@prisma/client", "@metalbasket/db"],
  async headers() {
    const base = securityHeaders();
    return [
      {
        source: "/:path*",
        headers: Object.entries(base).map(([key, value]) => ({ key, value })),
      },
    ];
  },
};

export default nextConfig;
