export type PairedDevice = {
  id: string;
  tradingAccountId: string;
  secret: string;
  status: "PENDING" | "PAIRED" | "REVOKED";
  login: string;
  server: string;
};

export type Pairing = PairedDevice & { code: string; expiresAt: Date };

export type HeartbeatBody = {
  account: { login: string; equity: number; balance: number };
  guard: { state: string };
  metals: { metal: string; state: string }[];
  eaTime: string;
};

export type IngestEvent = {
  eventId: string;
  seq: number;
  type: string;
  eaTime: string;
  data: unknown;
};

export interface IngestStore {
  findPairing(code: string): Promise<Pairing | null>;
  completePairing(deviceId: string, secret: string): Promise<void>;
  findDevice(deviceId: string): Promise<PairedDevice | null>;
  saveHeartbeat(device: PairedDevice, body: HeartbeatBody): Promise<void>;
  saveEvents(device: PairedDevice, events: IngestEvent[]): Promise<number>;
  nextEnvelope?(device: PairedDevice): Promise<Record<string, unknown>>;
}

export function memoryStore(seed: { pairing?: Pairing; device?: PairedDevice } = {}): IngestStore & {
  heartbeats: HeartbeatBody[];
  events: IngestEvent[];
} {
  let pairing = seed.pairing ?? null;
  let device = seed.device ?? null;
  const heartbeats: HeartbeatBody[] = [];
  const events: IngestEvent[] = [];
  const seen = new Set<string>();
  return {
    heartbeats,
    events,
    async findPairing(code) {
      if (!pairing || pairing.code !== code) return null;
      return pairing;
    },
    async completePairing(deviceId, secret) {
      if (!pairing || pairing.id !== deviceId) throw new Error("Unknown pairing");
      device = { ...pairing, secret, status: "PAIRED" };
      pairing = null;
    },
    async findDevice(deviceId) {
      return device?.id === deviceId ? device : null;
    },
    async saveHeartbeat(_device, body) {
      heartbeats.push(body);
    },
    async saveEvents(_device, incoming) {
      let max = 0;
      for (const event of incoming) {
        if (seen.has(event.eventId)) continue;
        seen.add(event.eventId);
        events.push(event);
        max = Math.max(max, event.seq);
      }
      return max;
    },
  };
}
