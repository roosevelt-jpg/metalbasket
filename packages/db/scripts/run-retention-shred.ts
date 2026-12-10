/**
 * Cron entry: crypto-shred hosted credentials after retention days post-lapse.
 * Schedule daily. HOSTED_PLAN_ENABLED may stay false — this still cleans scaffold rows.
 */
import { existsSync } from "node:fs";
import { prisma, shredLapsedHostedCredentials } from "../src/index.ts";

for (const envFile of [".env", "../../.env"]) {
  const url = new URL(envFile, import.meta.url);
  if (existsSync(url)) {
    try {
      process.loadEnvFile(url);
    } catch {
      /* ignore */
    }
  }
}

const result = await shredLapsedHostedCredentials();
console.log(
  JSON.stringify({
    ok: true,
    retentionDays: result.retentionDays,
    shreddedCount: result.shredded.length,
    hostedPlanEnabled: false,
  }),
);
await prisma.$disconnect();
