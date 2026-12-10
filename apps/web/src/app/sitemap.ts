import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://127.0.0.1:3000";
  return ["/", "/faq", "/terms", "/privacy", "/risk", "/support", "/login", "/signup"].map((path) => ({
    url: `${base}${path}`,
  }));
}
