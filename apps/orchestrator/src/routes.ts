import { prisma } from "@metalbasket/db";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { resolveAgentIdentity } from "./auth.js";

async function requireHost(request: Parameters<typeof resolveAgentIdentity>[0]) {
  const identity = resolveAgentIdentity(request);
  if (!identity) {
    const err = new Error("Unauthorized agent");
    (err as Error & { statusCode?: number }).statusCode = 401;
    throw err;
  }
  const host = await prisma.host.findUnique({ where: { name: identity.hostName } });
  if (!host) {
    const err = new Error("Unknown host");
    (err as Error & { statusCode?: number }).statusCode = 403;
    throw err;
  }
  return { identity, host };
}

export function registerAgentRoutes(app: FastifyInstance) {
  app.post("/v1/agent/heartbeat", async (request, reply) => {
    const { host } = await requireHost(request);
    const body = z
      .object({
        cpuPct: z.number().min(0).max(100).optional(),
        ramPct: z.number().min(0).max(100).optional(),
        diskPct: z.number().min(0).max(100).optional(),
        brokerPingMs: z.number().int().nonnegative().optional(),
        windowsBuild: z.string().optional(),
        mt5Build: z.string().optional(),
        agentVersion: z.string().optional(),
      })
      .parse(request.body ?? {});

    const updated = await prisma.host.update({
      where: { id: host.id },
      data: {
        lastSeenAt: new Date(),
        cpuPct: body.cpuPct,
        ramPct: body.ramPct,
        diskPct: body.diskPct,
        brokerPingMs: body.brokerPingMs,
        windowsBuild: body.windowsBuild,
        mt5Build: body.mt5Build,
        agentVersion: body.agentVersion,
        status: host.status === "DRAINING" ? "DRAINING" : "HEALTHY",
      },
    });
    return reply.send({
      ok: true,
      hostId: updated.id,
      hostedPlanEnabled: false,
    });
  });

  app.get("/v1/agent/jobs", async (request, reply) => {
    const { host } = await requireHost(request);
    const pending = await prisma.orchestratorJob.findMany({
      where: { hostId: host.id, status: "PENDING" },
      orderBy: { createdAt: "asc" },
      take: 5,
      include: {
        instance: {
          include: {
            tradingAccount: {
              include: { hostedCredential: true },
            },
          },
        },
      },
    });

    const jobs = [];
    for (const job of pending) {
      await prisma.orchestratorJob.update({
        where: { id: job.id },
        data: { status: "RUNNING", attempts: { increment: 1 } },
      });
      const cred = job.instance?.tradingAccount.hostedCredential;
      const envelope =
        cred && !cred.destroyedAt
          ? {
              ciphertext: cred.ciphertext,
              wrappedDataKey: cred.wrappedDataKey,
              kmsKeyId: cred.kmsKeyId,
            }
          : null;
      jobs.push({
        id: job.id,
        type: job.type,
        instanceId: job.instanceId,
        tradingAccountId: job.instance?.tradingAccountId ?? null,
        mt5Login: job.instance?.tradingAccount.mt5Login ?? null,
        mt5Server: job.instance?.tradingAccount.mt5Server ?? null,
        folderPath: job.instance?.folderPath ?? null,
        // Ciphertext envelope only — never plaintext. Agent unwraps via KMS.
        credentialEnvelope: envelope,
      });
    }
    return reply.send({ jobs });
  });

  app.post("/v1/agent/jobs/:id/result", async (request, reply) => {
    const { host } = await requireHost(request);
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const body = z
      .object({
        status: z.enum(["SUCCEEDED", "FAILED"]),
        error: z.string().optional(),
        instanceStatus: z
          .enum([
            "QUEUED",
            "STARTING",
            "LOGGING_IN",
            "RUNNING",
            "DEGRADED",
            "STOPPING",
            "STOPPED",
            "CREDENTIALS_INVALID",
          ])
          .optional(),
      })
      .parse(request.body ?? {});

    const job = await prisma.orchestratorJob.findUnique({ where: { id: params.id } });
    if (!job || job.hostId !== host.id) {
      return reply.code(404).send({ error: "Job not found" });
    }

    await prisma.orchestratorJob.update({
      where: { id: job.id },
      data: {
        status: body.status,
        error: body.error ?? null,
      },
    });

    if (job.instanceId && body.instanceStatus) {
      await prisma.hostedInstance.update({
        where: { id: job.instanceId },
        data: {
          status: body.instanceStatus,
          startedAt: body.instanceStatus === "RUNNING" ? new Date() : undefined,
        },
      });
    }

    if (job.instanceId && body.status === "SUCCEEDED") {
      const instance = await prisma.hostedInstance.findUnique({ where: { id: job.instanceId } });
      if (instance) {
        await prisma.hostedCredential.updateMany({
          where: { tradingAccountId: instance.tradingAccountId, destroyedAt: null },
          data: { lastUsedAt: new Date() },
        });
      }
    }

    return reply.send({ ok: true });
  });

  app.post("/v1/agent/instances/:id/status", async (request, reply) => {
    const { host } = await requireHost(request);
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const body = z
      .object({
        status: z.enum([
          "QUEUED",
          "STARTING",
          "LOGGING_IN",
          "RUNNING",
          "DEGRADED",
          "STOPPING",
          "STOPPED",
          "CREDENTIALS_INVALID",
        ]),
        memoryMb: z.number().int().positive().optional(),
        lastRestartReason: z.string().optional(),
      })
      .parse(request.body ?? {});

    const instance = await prisma.hostedInstance.findUnique({ where: { id: params.id } });
    if (!instance || instance.hostId !== host.id) {
      return reply.code(404).send({ error: "Instance not found" });
    }

    const updated = await prisma.hostedInstance.update({
      where: { id: instance.id },
      data: {
        status: body.status,
        memoryMb: body.memoryMb,
        lastRestartReason: body.lastRestartReason,
      },
    });
    return reply.send({ ok: true, status: updated.status });
  });
}
