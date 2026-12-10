import { decryptHostedSecret } from "@metalbasket/shared/kms";
import { join } from "node:path";
import type { HostAgentConfig } from "./config.js";
import type { OrchestratorClient, AgentJob } from "./client.js";
import {
  buildEphemeralIni,
  deleteEphemeralIni,
  iniPathForInstance,
  writeEphemeralIni,
} from "./ini.js";
import type { TerminalHandle, TerminalLauncher } from "./launcher.js";
import { destroyInstanceFolder, materializeInstance } from "./template.js";
import { evaluateInstance, recordRestart, type RestartBook } from "./watchdog.js";

export type RuntimeState = {
  handles: Map<string, TerminalHandle>;
  restartBooks: Map<string, RestartBook>;
  /** Password never logged; held only until ini deleted. */
  pendingIni: Map<string, { path: string; deadline: number }>;
};

export function createRuntimeState(): RuntimeState {
  return {
    handles: new Map(),
    restartBooks: new Map(),
    pendingIni: new Map(),
  };
}

export async function handleJob(input: {
  job: AgentJob;
  config: HostAgentConfig;
  launcher: TerminalLauncher;
  state: RuntimeState;
  client: OrchestratorClient;
}): Promise<void> {
  const { job, config, launcher, state, client } = input;
  try {
    if (!job.instanceId) throw new Error("Job missing instanceId");

    if (job.type === "PROVISION" || job.type === "UPDATE_PASSWORD") {
      await provision(job, config, launcher, state);
      await client.reportResult({
        jobId: job.id,
        status: "SUCCEEDED",
        instanceStatus: "RUNNING",
      });
      return;
    }

    if (job.type === "RESTART") {
      await restart(job, config, launcher, state);
      await client.reportResult({
        jobId: job.id,
        status: "SUCCEEDED",
        instanceStatus: "RUNNING",
      });
      return;
    }

    if (job.type === "DEPROVISION") {
      await deprovision(job, state);
      await client.reportResult({
        jobId: job.id,
        status: "SUCCEEDED",
        instanceStatus: "STOPPED",
      });
      return;
    }

    throw new Error(`Unsupported job type ${job.type}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "job failed";
    await client.reportResult({
      jobId: job.id,
      status: "FAILED",
      error: message,
      instanceStatus: job.type === "DEPROVISION" ? "STOPPED" : "DEGRADED",
    });
  }
}

async function provision(
  job: AgentJob,
  config: HostAgentConfig,
  launcher: TerminalLauncher,
  state: RuntimeState,
) {
  if (!job.credentialEnvelope) throw new Error("PROVISION requires credential envelope");
  if (!job.mt5Login || !job.mt5Server) throw new Error("PROVISION requires login/server");

  const password = decryptHostedSecret(job.credentialEnvelope, "agent");
  const instanceDir = job.folderPath ?? join(config.instancesRoot, job.instanceId!);
  await materializeInstance({ goldenDir: config.goldenTemplateDir, instanceDir });

  const iniPath = iniPathForInstance(instanceDir);
  const ini = buildEphemeralIni({
    login: job.mt5Login,
    password,
    server: job.mt5Server,
  });
  await writeEphemeralIni(iniPath, ini);
  state.pendingIni.set(job.instanceId!, {
    path: iniPath,
    deadline: Date.now() + config.iniTtlMs,
  });

  const handle = await launcher.start({
    instanceId: job.instanceId!,
    instanceDir,
    iniPath,
  });
  state.handles.set(job.instanceId!, handle);
  state.restartBooks.set(job.instanceId!, { timestamps: [] });
}

async function restart(
  job: AgentJob,
  config: HostAgentConfig,
  launcher: TerminalLauncher,
  state: RuntimeState,
) {
  const existing = state.handles.get(job.instanceId!);
  if (existing) await existing.kill();

  const instanceDir = job.folderPath ?? join(config.instancesRoot, job.instanceId!);
  // Restarts use MT5's own encrypted store — no password re-inject unless UPDATE_PASSWORD.
  const iniPath = iniPathForInstance(instanceDir);
  await deleteEphemeralIni(iniPath);

  const handle = await launcher.start({
    instanceId: job.instanceId!,
    instanceDir,
    iniPath,
  });
  handle.connected = true;
  state.handles.set(job.instanceId!, handle);
  const book = state.restartBooks.get(job.instanceId!) ?? { timestamps: [] };
  state.restartBooks.set(job.instanceId!, recordRestart(book));
}

async function deprovision(job: AgentJob, state: RuntimeState) {
  const handle = state.handles.get(job.instanceId!);
  if (handle) await handle.kill();
  state.handles.delete(job.instanceId!);
  state.restartBooks.delete(job.instanceId!);
  const pending = state.pendingIni.get(job.instanceId!);
  if (pending) {
    await deleteEphemeralIni(pending.path);
    state.pendingIni.delete(job.instanceId!);
  }
  if (job.folderPath) await destroyInstanceFolder(job.folderPath);
}

export async function sweepEphemeralInis(state: RuntimeState, now = Date.now()): Promise<number> {
  let deleted = 0;
  for (const [instanceId, pending] of state.pendingIni) {
    const handle = state.handles.get(instanceId);
    if (handle?.connected || now >= pending.deadline) {
      await deleteEphemeralIni(pending.path);
      state.pendingIni.delete(instanceId);
      deleted += 1;
    }
  }
  return deleted;
}

export async function runWatchdogPass(input: {
  state: RuntimeState;
  config: HostAgentConfig;
  launcher: TerminalLauncher;
  client: OrchestratorClient;
}): Promise<void> {
  const { state, config, launcher, client } = input;
  for (const [instanceId, handle] of state.handles) {
    const book = state.restartBooks.get(instanceId) ?? { timestamps: [] };
    const decision = evaluateInstance({
      handle,
      processAlive: state.handles.has(instanceId),
      metalLinkHeartbeatAgeMs: Date.now() - handle.lastHeartbeatAt,
      terminalConnected: handle.connected,
      algoTradingAllowed: true,
      memoryMb: handle.memoryMb,
      memoryLimitMb: config.memoryLimitMb,
      restartBook: book,
    });

    if (decision.action === "ok" || decision.action === "wait") continue;

    if (decision.action === "degraded") {
      await client.reportInstanceStatus({
        instanceId,
        status: "DEGRADED",
        memoryMb: handle.memoryMb,
        lastRestartReason: decision.reason,
      });
      continue;
    }

    await handle.kill();
    const instanceDir = join(config.instancesRoot, instanceId);
    const iniPath = iniPathForInstance(instanceDir);
    const next = await launcher.start({ instanceId, instanceDir, iniPath });
    next.connected = true;
    state.handles.set(instanceId, next);
    state.restartBooks.set(instanceId, recordRestart(book));
    await client.reportInstanceStatus({
      instanceId,
      status: "RUNNING",
      memoryMb: next.memoryMb,
      lastRestartReason: decision.reason,
    });
  }
}
