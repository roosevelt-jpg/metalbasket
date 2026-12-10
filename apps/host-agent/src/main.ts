import { existsSync } from "node:fs";
import { loadConfig } from "./config.js";
import { createHttpClient } from "./client.js";
import { createHostAgent } from "./agent.js";
import { createSimLauncher, createWindowsLauncher } from "./launcher.js";
import { ensureGoldenTemplate } from "./template.js";

for (const envFile of ["../../.env", "../../packages/db/.env"]) {
  if (existsSync(new URL(envFile, import.meta.url))) {
    try {
      process.loadEnvFile(new URL(envFile, import.meta.url));
    } catch {
      /* ignore */
    }
  }
}

const config = loadConfig();
if (!config.agentToken) {
  console.error("ORCHESTRATOR_AGENT_TOKEN is required");
  process.exit(1);
}

await ensureGoldenTemplate(config.goldenTemplateDir);

const client = createHttpClient({
  baseUrl: config.orchestratorBaseUrl,
  hostName: config.hostName,
  token: config.agentToken,
});
const launcher = config.simMode ? createSimLauncher() : createWindowsLauncher();
const agent = createHostAgent({ config, client, launcher });

console.log(
  JSON.stringify({
    service: "host-agent",
    hostName: config.hostName,
    simMode: config.simMode,
    hostedPlanEnabled: false,
  }),
);

const intervalMs = Number(process.env.HOST_AGENT_TICK_MS ?? 10_000);
setInterval(() => {
  agent.tick().catch((error: unknown) => {
    console.error(error);
  });
}, intervalMs);

await agent.tick();
