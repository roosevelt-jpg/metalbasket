import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  transpilePackages: ["@metalbasket/ui", "@metalbasket/shared", "@metalbasket/emails"],
  serverExternalPackages: ["@prisma/client", "@metalbasket/db"],
  // CSP with per-request nonces is set in middleware only, so it is not duplicated here.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
