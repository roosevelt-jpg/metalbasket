import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { redisSetOnce } from "./redis.js";
import { requestMac, signEnvelope } from "./sign.js";
import type { IngestStore, PairedDevice } from "./store.js";

const heartbeatSchema = z.object({
  eaTime: z.string().datetime(),
  account: z.object({
    login: z.string(),
    equity: z.number(),
    balance: z.number(),
  }),
  guard: z.object({ state: z.string() }),
  metals: z.array(z.object({ metal: z.enum(["XAU", "XAG"]), state: z.string() })).max(2),
});

const eventsSchema = z.object({
  events: z
    .array(
      z.object({
        eventId: z.string().min(1),
        seq: z.number().int().nonnegative(),
        type: z.string().min(1),
        eaTime: z.string().datetime(),
        data: z.unknown(),
      }),
    )
    .max(200),
});

const seen = new Map<string, number>();

export function registerEaRoutes(app: FastifyInstance, store: IngestStore, options?: { redis?: boolean }) {
  app.post("/v1/ea/pair", async (request, reply) => {
    const body = z
      .object({
        pairingCode: z.string().min(4),
        mt5Login: z.string(),
        mt5Server: z.string(),
        accountType: z.enum(["DEMO", "LIVE"]),
        eaVersion: z.string(),
        linkVersion: z.string(),
        terminalBuild: z.string(),
      })
      .parse(request.body);
    const pairing = await store.findPairing(body.pairingCode);
    if (!pairing || pairing.expiresAt.getTime() < Date.now()) {
      return reply.code(401).send({ error: "Pairing code is expired or unknown." });
    }
    if (pairing.login !== body.mt5Login || pairing.server !== body.mt5Server) {
      return reply.code(401).send({ error: "The login does not match the verified account." });
    }
    const secret = randomBytes(32).toString("hex");
    await store.completePairing(pairing.id, secret);
    return { deviceId: pairing.id, deviceSecret: secret };
  });

  app.post("/v1/ea/heartbeat", async (request, reply) => {
    const device = await authenticate(request.raw.method ?? "POST", "/v1/ea/heartbeat", request, store);
    if ("error" in device) return reply.code(device.status).send({ error: device.error });
    const body = heartbeatSchema.parse(request.body);
    if (body.account.login !== device.device.login) {
      return reply.code(401).send({ error: "Heartbeat login does not match the paired account." });
    }
    const replayKey = `hb:${device.device.id}:${request.headers["x-timestamp"]}:${device.bodyHash}`;
    const fresh = options?.redis ? await redisSetOnce(replayKey, 600) : remember(replayKey);
    if (!fresh) return reply.code(409).send({ error: "Replay" });
    const last = seen.get(device.device.id) ?? 0;
    const now = Date.now();
    if (now - last < 3000) return reply.code(429).send({ error: "Too many heartbeats" });
    seen.set(device.device.id, now);
    await store.saveHeartbeat(device.device, body);
    const envelope = store.nextEnvelope
      ? await store.nextEnvelope(device.device)
      : {
          serverTime: new Date().toISOString(),
          lease: { expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString() },
          runState: { fleetPaused: false, accountPaused: false, metalPaused: { XAU: false, XAG: false } },
          settings: { version: 1, doc: { profile: "both_conservative" } },
        };
    return { ...envelope, signature: signEnvelope(device.device.secret, envelope) };
  });

  app.post("/v1/ea/events", async (request, reply) => {
    const device = await authenticate(request.raw.method ?? "POST", "/v1/ea/events", request, store);
    if ("error" in device) return reply.code(device.status).send({ error: device.error });
    const body = eventsSchema.parse(request.body);
    const replayKey = `ev:${device.device.id}:${request.headers["x-timestamp"]}:${device.bodyHash}`;
    const fresh = options?.redis ? await redisSetOnce(replayKey, 600) : remember(replayKey);
    if (!fresh) return reply.code(409).send({ error: "Replay" });
    const acceptedThroughSeq = await store.saveEvents(
      device.device,
      body.events.map((event) => ({ ...event, data: event.data ?? null })),
    );
    return { acceptedThroughSeq };
  });
}

const replays = new Set<string>();

function remember(key: string): boolean {
  if (replays.has(key)) return false;
  replays.add(key);
  return true;
}

async function authenticate(
  method: string,
  path: string,
  request: { headers: Record<string, string | string[] | undefined>; body: unknown },
  store: IngestStore,
): Promise<{ status: number; error: string } | { device: PairedDevice; bodyHash: string }> {
  const deviceId = header(request.headers, "x-device-id");
  const timestamp = header(request.headers, "x-timestamp");
  const signature = header(request.headers, "x-signature");
  if (!deviceId || !timestamp || !signature) return { status: 401, error: "Missing signature" };
  const skew = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(skew) || skew > 300) return { status: 401, error: "Clock skew" };
  const device = await store.findDevice(deviceId);
  if (!device || device.status === "REVOKED") return { status: 401, error: "Device is not paired" };
  const raw = JSON.stringify(request.body);
  const expected = requestMac(device.secret, timestamp, method, path, raw);
  if (expected !== signature) return { status: 401, error: "Bad signature" };
  return { device, bodyHash: expected.slice(0, 16) };
}

function header(headers: Record<string, string | string[] | undefined>, name: string): string {
  const value = headers[name];
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}
