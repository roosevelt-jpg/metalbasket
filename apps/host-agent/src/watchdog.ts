import type { TerminalHandle } from "./launcher.js";

export type WatchdogDecision =
  | { action: "ok" }
  | { action: "restart"; reason: string }
  | { action: "degraded"; reason: string }
  | { action: "wait"; reason: string };

export type RestartBook = {
  timestamps: number[];
};

const BACKOFF_MS = [10_000, 30_000, 120_000];

export function nextBackoffMs(restartCountInWindow: number): number {
  return BACKOFF_MS[Math.min(restartCountInWindow, BACKOFF_MS.length - 1)] ?? 120_000;
}

export function recordRestart(book: RestartBook, now = Date.now()): RestartBook {
  const hourAgo = now - 60 * 60 * 1000;
  return { timestamps: [...book.timestamps.filter((t) => t >= hourAgo), now] };
}

export function evaluateInstance(input: {
  handle: TerminalHandle | null;
  processAlive: boolean;
  metalLinkHeartbeatAgeMs: number;
  terminalConnected: boolean;
  algoTradingAllowed: boolean;
  memoryMb: number;
  memoryLimitMb: number;
  restartBook: RestartBook;
  now?: number;
}): WatchdogDecision {
  const now = input.now ?? Date.now();
  const hourAgo = now - 60 * 60 * 1000;
  const restartsLastHour = input.restartBook.timestamps.filter((t) => t >= hourAgo).length;

  if (!input.handle || !input.processAlive) {
    if (restartsLastHour >= 3) {
      return { action: "degraded", reason: "process_dead_restart_budget_exhausted" };
    }
    return { action: "restart", reason: "process_dead" };
  }

  if (input.handle.exiting && input.handle.frozen) {
    const frozenFor = now - input.handle.lastHeartbeatAt;
    if (frozenFor > 120_000) {
      return { action: "restart", reason: "exiting_frozen_over_2m" };
    }
    return { action: "wait", reason: "exiting_allow_grace" };
  }

  if (input.handle.exiting) {
    return { action: "wait", reason: "exiting_never_kill" };
  }

  if (input.metalLinkHeartbeatAgeMs > 30_000 || input.handle.frozen) {
    if (restartsLastHour >= 3) {
      return { action: "degraded", reason: "heartbeat_stale_restart_budget_exhausted" };
    }
    return { action: "restart", reason: "heartbeat_stale_or_frozen" };
  }

  if (!input.terminalConnected) {
    if (restartsLastHour >= 3) {
      return { action: "degraded", reason: "not_connected_restart_budget_exhausted" };
    }
    return { action: "restart", reason: "terminal_not_connected" };
  }

  if (!input.algoTradingAllowed) {
    return { action: "degraded", reason: "algo_trading_disabled" };
  }

  if (input.memoryMb > input.memoryLimitMb) {
    if (restartsLastHour >= 3) {
      return { action: "degraded", reason: "memory_over_limit_restart_budget_exhausted" };
    }
    return { action: "restart", reason: "memory_over_limit" };
  }

  return { action: "ok" };
}
