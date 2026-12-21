import { existsSync, readFileSync } from "node:fs";
import type { ServerOptions as HttpsServerOptions } from "node:https";
import { createOrchestratorApp } from "./app.js";

for (const envFile of ["../../.env", "../../packages/db/.env"]) {
  if (!process.env.DATABASE_URL && existsSync(new URL(envFile, import.meta.url))) {
    process.loadEnvFile(new URL(envFile, import.meta.url));
  }
}

function loadMutualTlsOptions(): HttpsServerOptions | undefined {
  const keyPath = process.env.ORCHESTRATOR_TLS_KEY?.trim() ?? "";
  const certPath = process.env.ORCHESTRATOR_TLS_CERT?.trim() ?? "";
  const caPath = process.env.ORCHESTRATOR_TLS_CA?.trim() ?? "";
  const configured = [keyPath, certPath, caPath].filter(Boolean).length;
  if (configured === 0) return undefined;
  if (configured !== 3) {
    throw new Error(
      "ORCHESTRATOR_TLS_KEY, ORCHESTRATOR_TLS_CERT, and ORCHESTRATOR_TLS_CA must all be set for mutual TLS",
    );
  }
  return {
    key: readFileSync(keyPath),
    cert: readFileSync(certPath),
    ca: readFileSync(caPath),
    requestCert: true,
    rejectUnauthorized: true,
  };
}

const port = Number(process.env.ORCHESTRATOR_PORT ?? 4100);
const https = loadMutualTlsOptions();
const app = createOrchestratorApp({ logger: true, https });

app
  .listen({ port, host: "127.0.0.1" })
  .then((address) => {
    app.log.info(
      { address, hostedPlanEnabled: false, mutualTls: Boolean(https) },
      "orchestrator listening",
    );
  })
  .catch((error: unknown) => {
    app.log.error(error);
    process.exit(1);
  });
