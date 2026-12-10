import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  transpilePackages: ["@metalbasket/ui", "@metalbasket/shared", "@metalbasket/emails"],
  serverExternalPackages: ["@prisma/client", "@metalbasket/db"],
};

export default nextConfig;
