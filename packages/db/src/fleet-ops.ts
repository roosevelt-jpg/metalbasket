import type { Role } from "@prisma/client";
import { prisma } from "./index.js";
import { scheduleOrchestratorJob } from "./hosted.js";

/**
 * Host-loss drill / rebalance: mark the failed host unhealthy and re-home
 * instances onto a spare host. Broker-side stops stay with the account;
 * the platform never places trades. No credential plaintext is touched.
 */
export async function rehomeInstancesAfterHostLoss(input: {
  failedHostId: string;
  targetHostId: string;
  actorId: string;
  actorRole: Role;
  reason?: string;
}) {
  if (input.failedHostId === input.targetHostId) {
    throw new Error("Target host must differ from the failed host.");
  }
  const [failed, target] = await Promise.all([
    prisma.host.findUnique({ where: { id: input.failedHostId }, include: { instances: true } }),
    prisma.host.findUnique({ where: { id: input.targetHostId }, include: { instances: true } }),
  ]);
  if (!failed || !target) throw new Error("Host not found.");

  const free = target.capacity - target.instances.length;
  if (free < failed.instances.length) {
    throw new Error(`Target host lacks capacity (${free} free, need ${failed.instances.length}).`);
  }

  await prisma.host.update({
    where: { id: failed.id },
    data: { status: "UNHEALTHY" },
  });

  const moved: { instanceId: string; jobId: string }[] = [];
  for (const instance of failed.instances) {
    await prisma.hostedInstance.update({
      where: { id: instance.id },
      data: {
        hostId: target.id,
        status: "STARTING",
        lastRestartReason: input.reason ?? "host_loss_rehome",
        restartsLast24h: { increment: 1 },
      },
    });
    const job = await scheduleOrchestratorJob({
      type: "MOVE",
      instanceId: instance.id,
      hostId: target.id,
      createdById: input.actorId,
    });
    moved.push({ instanceId: instance.id, jobId: job.id });
  }

  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: "HOST_LOSS_REHOME",
      targetType: "Host",
      targetId: failed.id,
      before: { status: failed.status, instanceCount: failed.instances.length },
      after: {
        failedHostId: failed.id,
        targetHostId: target.id,
        moved: moved.length,
        reason: input.reason ?? "host_loss_rehome",
      },
    },
  });

  return {
    failedHostId: failed.id,
    targetHostId: target.id,
    moved,
    note: "Broker stops remain on the account; no duplicate baskets are opened by this drill.",
  };
}

export function recommendHostCapacity(input: {
  peakCpuPct: number;
  peakRamPct: number;
  observedInstances: number;
  cpuBudgetPct?: number;
  ramBudgetPct?: number;
}) {
  const cpuBudget = input.cpuBudgetPct ?? 60;
  const ramBudget = input.ramBudgetPct ?? 75;
  if (input.observedInstances <= 0) return { capacity: 0, limitedBy: "none" as const };
  const cpuScale = input.peakCpuPct > 0 ? cpuBudget / input.peakCpuPct : 1;
  const ramScale = input.peakRamPct > 0 ? ramBudget / input.peakRamPct : 1;
  const scale = Math.min(cpuScale, ramScale, 1);
  const capacity = Math.max(1, Math.floor(input.observedInstances * scale));
  const limitedBy = cpuScale <= ramScale ? ("cpu" as const) : ("ram" as const);
  return { capacity, limitedBy, cpuScale, ramScale };
}

/** Break-glass: audited staff action that must never reveal credentials. */
export async function recordBreakGlass(input: {
  actorId: string;
  actorRole: Role;
  hostId: string;
  reason: string;
  action: string;
}) {
  if (!input.reason.trim()) throw new Error("Break-glass reason is required.");
  return prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: "HOST_BREAK_GLASS",
      targetType: "Host",
      targetId: input.hostId,
      after: {
        action: input.action,
        reason: input.reason,
        credentialsRevealed: false,
        tradingUiOpened: false,
      },
    },
  });
}
