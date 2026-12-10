export type HostAgentConfig = {
  hostName: string;
  agentToken: string;
  orchestratorBaseUrl: string;
  goldenTemplateDir: string;
  instancesRoot: string;
  agentVersion: string;
  /** Simulation mode — no real terminal64.exe (Linux CI / local). */
  simMode: boolean;
  iniTtlMs: number;
  memoryLimitMb: number;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): HostAgentConfig {
  return {
    hostName: env.HOST_AGENT_NAME ?? "local-host-1",
    agentToken: env.ORCHESTRATOR_AGENT_TOKEN ?? "",
    orchestratorBaseUrl: env.ORCHESTRATOR_URL ?? "http://127.0.0.1:4100",
    goldenTemplateDir: env.HOST_GOLDEN_DIR ?? "D:/mb/golden",
    instancesRoot: env.HOST_INSTANCES_ROOT ?? "D:/mb/instances",
    agentVersion: env.HOST_AGENT_VERSION ?? "0.0.1-scaffold",
    simMode: env.HOST_AGENT_SIM !== "0",
    iniTtlMs: Number(env.HOST_INI_TTL_MS ?? 120_000),
    memoryLimitMb: Number(env.HOST_MEMORY_LIMIT_MB ?? 1536),
  };
}
