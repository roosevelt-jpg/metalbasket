import { cpus, freemem, totalmem } from "node:os";
import { statfs } from "node:fs/promises";

export type HostMetrics = {
  cpuPct: number;
  ramPct: number;
  diskPct: number;
  brokerPingMs?: number;
};

/** Best-effort host metrics for heartbeat (Linux + Windows Node). */
export async function collectHostMetrics(diskPath = process.cwd()): Promise<HostMetrics> {
  const load = cpus().reduce((sum, c) => {
    const total = Object.values(c.times).reduce((a, b) => a + b, 0);
    const idle = c.times.idle;
    return sum + (1 - idle / total);
  }, 0);
  const cpuPct = Math.round((load / Math.max(cpus().length, 1)) * 1000) / 10;
  const ramPct = Math.round((1 - freemem() / totalmem()) * 1000) / 10;

  let diskPct = 0;
  try {
    const fs = await statfs(diskPath);
    const total = Number(fs.blocks) * Number(fs.bsize);
    const free = Number(fs.bfree) * Number(fs.bsize);
    diskPct = total > 0 ? Math.round((1 - free / total) * 1000) / 10 : 0;
  } catch {
    diskPct = 0;
  }

  return { cpuPct, ramPct, diskPct };
}
