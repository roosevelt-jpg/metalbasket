/**
 * Cron entry: expire timed access / hosting grace — kick Telegram group + pause bot entries.
 * Schedule hourly (or with the daily jobs).
 */
import { existsSync } from "node:fs";
import { enforceAccessExpiry, prisma } from "../src/index.ts";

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

const result = await enforceAccessExpiry();
console.log(JSON.stringify({ ok: true, ...result }));
await prisma.$disconnect();
