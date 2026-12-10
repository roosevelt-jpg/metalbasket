import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  transpilePackages: [
    "@metalbasket/ui",
    "@metalbasket/shared",
    "@metalbasket/emails",
    "@metalbasket/db",
  ],
};

export default nextConfig;
