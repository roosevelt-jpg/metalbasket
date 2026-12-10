import type { HostAgentConfig } from "./config.js";
import type { OrchestratorClient } from "./client.js";
import {
  createRuntimeState,
  handleJob,
  runWatchdogPass,
  sweepEphemeralInis,
  type RuntimeState,
} from "./jobs.js";
import type { TerminalLauncher } from "./launcher.js";
import { collectHostMetrics } from "./metrics.js";

export type HostAgent = {
  state: RuntimeState;
  tick(): Promise<void>;
};

export function createHostAgent(input: {
  config: HostAgentConfig;
  client: OrchestratorClient;
  launcher: TerminalLauncher;
}): HostAgent {
  const state = createRuntimeState();

  return {
    state,
    async tick() {
      const metrics = await collectHostMetrics(input.config.instancesRoot);
      await input.client.heartbeat({
        ...metrics,
        agentVersion: input.config.agentVersion,
        windowsBuild: input.config.simMode ? "sim" : undefined,
        mt5Build: input.config.simMode ? "sim" : undefined,
      });

      const jobs = await input.client.pullJobs();
      for (const job of jobs) {
        await handleJob({
          job,
          config: input.config,
          launcher: input.launcher,
          state,
          client: input.client,
        });
      }

      await sweepEphemeralInis(state);
      await runWatchdogPass({
        state,
        config: input.config,
        launcher: input.launcher,
        client: input.client,
      });
    },
  };
}
