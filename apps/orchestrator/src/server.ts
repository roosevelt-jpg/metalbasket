import { existsSync } from "node:fs";
import { createOrchestratorApp } from "./app.js";

for (const envFile of ["../../.env", "../../packages/db/.env"]) {
  if (!process.env.DATABASE_URL && existsSync(new URL(envFile, import.meta.url))) {
    process.loadEnvFile(new URL(envFile, import.meta.url));
  }
}

const port = Number(process.env.ORCHESTRATOR_PORT ?? 4100);
const app = createOrchestratorApp({ logger: true });

app
  .listen({ port, host: "127.0.0.1" })
  .then((address) => {
    app.log.info({ address, hostedPlanEnabled: false }, "orchestrator listening");
  })
  .catch((error: unknown) => {
    app.log.error(error);
    process.exit(1);
  });
