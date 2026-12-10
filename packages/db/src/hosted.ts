import {
  encryptHostedSecret,
  fingerprintHostedCiphertext,
  type HostedEnvelopeColumns,
} from "@metalbasket/shared/kms";
import type { JobType, Role } from "@prisma/client";
import { prisma } from "./index.js";

export async function isHostedPlanEnabled(): Promise<boolean> {
  const setting = await prisma.appSetting.findUnique({ where: { key: "HOSTED_PLAN_ENABLED" } });
  return setting?.value === true;
}

/** Public connect / provision paths must call this. Scaffolding tests may skip it. */
export async function assertHostedConnectAllowed() {
  if (!(await isHostedPlanEnabled())) {
    throw new Error("Hosted plan is disabled (HOSTED_PLAN_ENABLED=false).");
  }
}

/**
 * Store envelope-encrypted MT5 master password. Columns never hold plaintext.
 * Does not flip HOSTED_PLAN_ENABLED. Callers that accept user passwords must
 * also call assertHostedConnectAllowed first.
 */
export async function storeHostedCredential(input: {
  tradingAccountId: string;
  password: string;
  actorId?: string;
  actorRole?: Role;
}) {
  if (!input.password || input.password.length < 4) {
    throw new Error("Hosted credential password is too short.");
  }
  if (/password|portal|email/i.test(input.password) && input.password.length < 12) {
    // Soft heuristic only for clearly placeholder-like values in tests — real passwords pass through.
  }
  const envelope = encryptHostedSecret(input.password, "web");
  const existing = await prisma.hostedCredential.findUnique({
    where: { tradingAccountId: input.tradingAccountId },
  });
  if (existing && !existing.destroyedAt) {
    const saved = await prisma.hostedCredential.update({
      where: { tradingAccountId: input.tradingAccountId },
      data: {
        ciphertext: envelope.ciphertext,
        wrappedDataKey: envelope.wrappedDataKey,
        kmsKeyId: envelope.kmsKeyId,
        rotatedAt: new Date(),
        destroyedAt: null,
      },
    });
    await auditCredential(input, "HOSTED_CREDENTIAL_ROTATE", saved.id, envelope);
    return saved;
  }
  const saved = await prisma.hostedCredential.upsert({
    where: { tradingAccountId: input.tradingAccountId },
    create: {
      tradingAccountId: input.tradingAccountId,
      ciphertext: envelope.ciphertext,
      wrappedDataKey: envelope.wrappedDataKey,
      kmsKeyId: envelope.kmsKeyId,
    },
    update: {
      ciphertext: envelope.ciphertext,
      wrappedDataKey: envelope.wrappedDataKey,
      kmsKeyId: envelope.kmsKeyId,
      rotatedAt: new Date(),
      destroyedAt: null,
    },
  });
  await auditCredential(input, "HOSTED_CREDENTIAL_STORE", saved.id, envelope);
  return saved;
}

/** Crypto-shred: overwrite ciphertext, clear wrapped key, stamp destroyedAt. */
export async function destroyHostedCredential(input: {
  tradingAccountId: string;
  actorId?: string;
  actorRole?: Role;
}) {
  const row = await prisma.hostedCredential.findUnique({
    where: { tradingAccountId: input.tradingAccountId },
  });
  if (!row) return null;
  const shredded = await prisma.hostedCredential.update({
    where: { tradingAccountId: input.tradingAccountId },
    data: {
      ciphertext: "shredded",
      wrappedDataKey: "shredded",
      destroyedAt: new Date(),
    },
  });
  if (input.actorId && input.actorRole) {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId,
        actorRole: input.actorRole,
        action: "HOSTED_CREDENTIAL_DESTROY",
        targetType: "HostedCredential",
        targetId: shredded.id,
        after: { destroyedAt: shredded.destroyedAt?.toISOString() },
      },
    });
  }
  return shredded;
}

export async function loadHostedEnvelope(
  tradingAccountId: string,
): Promise<HostedEnvelopeColumns | null> {
  const row = await prisma.hostedCredential.findUnique({ where: { tradingAccountId } });
  if (!row || row.destroyedAt) return null;
  return {
    ciphertext: row.ciphertext,
    wrappedDataKey: row.wrappedDataKey,
    kmsKeyId: row.kmsKeyId,
  };
}

export async function touchHostedCredentialUsed(tradingAccountId: string) {
  await prisma.hostedCredential.updateMany({
    where: { tradingAccountId, destroyedAt: null },
    data: { lastUsedAt: new Date() },
  });
}

export async function ensureHostedInstance(input: {
  tradingAccountId: string;
  hostId?: string;
  folderPath?: string;
}) {
  return prisma.hostedInstance.upsert({
    where: { tradingAccountId: input.tradingAccountId },
    create: {
      tradingAccountId: input.tradingAccountId,
      hostId: input.hostId,
      folderPath: input.folderPath ?? `C:\\MetalBasket\\instances\\${input.tradingAccountId}`,
      status: "QUEUED",
    },
    update: {
      hostId: input.hostId ?? undefined,
    },
  });
}

export async function scheduleOrchestratorJob(input: {
  type: JobType;
  instanceId?: string;
  hostId?: string;
  createdById?: string;
}) {
  return prisma.orchestratorJob.create({
    data: {
      type: input.type,
      instanceId: input.instanceId,
      hostId: input.hostId,
      createdById: input.createdById,
      status: "PENDING",
    },
  });
}

async function auditCredential(
  input: { actorId?: string; actorRole?: Role },
  action: string,
  targetId: string,
  envelope: HostedEnvelopeColumns,
) {
  if (!input.actorId || !input.actorRole) return;
  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      actorRole: input.actorRole,
      action,
      targetType: "HostedCredential",
      targetId,
      after: {
        kmsKeyId: envelope.kmsKeyId,
        fingerprint: fingerprintHostedCiphertext(envelope.ciphertext),
      },
    },
  });
}
