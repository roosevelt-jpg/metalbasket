import { spawn, type ChildProcess } from "node:child_process";
import { join } from "node:path";

export type TerminalHandle = {
  instanceId: string;
  pid: number;
  startedAt: number;
  connected: boolean;
  heartbeatSeq: number;
  lastHeartbeatAt: number;
  memoryMb: number;
  exiting: boolean;
  frozen: boolean;
  kill: () => Promise<void>;
};

export type TerminalLauncher = {
  start(input: {
    instanceId: string;
    instanceDir: string;
    iniPath: string;
  }): Promise<TerminalHandle>;
};

/** Linux/CI simulator — no terminal64.exe. */
export function createSimLauncher(): TerminalLauncher & {
  handles: Map<string, TerminalHandle>;
  markConnected(instanceId: string): void;
  markFrozen(instanceId: string): void;
  markExiting(instanceId: string): void;
  bumpHeartbeat(instanceId: string): void;
} {
  const handles = new Map<string, TerminalHandle>();

  return {
    handles,
    async start(input) {
      const existing = handles.get(input.instanceId);
      if (existing) await existing.kill();

      const handle: TerminalHandle = {
        instanceId: input.instanceId,
        pid: 10_000 + handles.size + 1,
        startedAt: Date.now(),
        connected: false,
        heartbeatSeq: 0,
        lastHeartbeatAt: Date.now(),
        memoryMb: 420,
        exiting: false,
        frozen: false,
        kill: async () => {
          handles.delete(input.instanceId);
        },
      };
      handles.set(input.instanceId, handle);
      // Simulate login shortly after start (tests can also call markConnected).
      setTimeout(() => {
        const h = handles.get(input.instanceId);
        if (h) {
          h.connected = true;
          h.heartbeatSeq += 1;
          h.lastHeartbeatAt = Date.now();
        }
      }, 5);
      return handle;
    },
    markConnected(instanceId) {
      const h = handles.get(instanceId);
      if (h) {
        h.connected = true;
        h.heartbeatSeq += 1;
        h.lastHeartbeatAt = Date.now();
      }
    },
    markFrozen(instanceId) {
      const h = handles.get(instanceId);
      if (h) h.frozen = true;
    },
    markExiting(instanceId) {
      const h = handles.get(instanceId);
      if (h) h.exiting = true;
    },
    bumpHeartbeat(instanceId) {
      const h = handles.get(instanceId);
      if (h && !h.frozen) {
        h.heartbeatSeq += 1;
        h.lastHeartbeatAt = Date.now();
      }
    },
  };
}

/** Windows stub — only used when HOST_AGENT_SIM=0 on a real host. */
export function createWindowsLauncher(): TerminalLauncher {
  return {
    async start(input) {
      const exe = join(input.instanceDir, "terminal64.exe");
      let child: ChildProcess | null = spawn(exe, ["/portable", `/config:${input.iniPath}`], {
        cwd: input.instanceDir,
        detached: true,
        stdio: "ignore",
        windowsHide: true,
      });
      child.unref();
      const pid = child.pid ?? 0;
      return {
        instanceId: input.instanceId,
        pid,
        startedAt: Date.now(),
        connected: false,
        heartbeatSeq: 0,
        lastHeartbeatAt: Date.now(),
        memoryMb: 0,
        exiting: false,
        frozen: false,
        kill: async () => {
          if (child?.pid) {
            try {
              process.kill(child.pid);
            } catch {
              /* already gone */
            }
          }
          child = null;
        },
      };
    },
  };
}
