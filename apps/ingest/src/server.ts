import { existsSync } from "node:fs";
import { createApp } from "./app.js";
import { prismaStore } from "./prisma-store.js";
import { initIngestSentry } from "./sentry.js";

for (const envFile of ["../../.env", "../../packages/db/.env"]) {
  if (!process.env.DATABASE_URL && existsSync(new URL(envFile, import.meta.url))) {
    process.loadEnvFile(new URL(envFile, import.meta.url));
  }
}

initIngestSentry();

const port = Number(process.env.INGEST_PORT ?? 4000);
const app = createApp(prismaStore(), {
  redis: !process.env.REDIS_URL?.includes("dummy"),
  logger: true,
});

app
  .listen({ port, host: "127.0.0.1" })
  .then((address) => {
    app.log.info({ address }, "ingest listening");
  })
  .catch((error: unknown) => {
    app.log.error(error);
    process.exit(1);
  });
