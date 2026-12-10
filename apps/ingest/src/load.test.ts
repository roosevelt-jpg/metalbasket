import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { requestMac } from "./sign.js";
import type { HeartbeatBody, IngestEvent, IngestStore, PairedDevice, Pairing } from "./store.js";

const TERMINALS = 1000;
const P95_BUDGET_MS = 200;

function multiStore(count: number): IngestStore & { devices: Map<string, PairedDevice> } {
  const devices = new Map<string, PairedDevice>();
  for (let i = 0; i < count; i += 1) {
    const id = `load-dev-${i}`;
    devices.set(id, {
      id,
      tradingAccountId: `load-acct-${i}`,
      secret: `load-secret-${i}`,
      status: "PAIRED",
      login: String(60000000 + i),
      server: "PUPrime-Demo",
    });
  }
  return {
    devices,
    async findPairing(_code: string): Promise<Pairing | null> {
      return null;
    },
    async completePairing() {},
    async findDevice(deviceId) {
      return devices.get(deviceId) ?? null;
    },
    async saveHeartbeat(_device: PairedDevice, _body: HeartbeatBody) {},
    async saveEvents(_device: PairedDevice, _events: IngestEvent[]) {
      return 0;
    },
  };
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return Number.POSITIVE_INFINITY;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[index] ?? Number.POSITIVE_INFINITY;
}

describe("ingest load", () => {
  it(`handles ${TERMINALS} heartbeats with p95 under ${P95_BUDGET_MS} ms`, async () => {
    const store = multiStore(TERMINALS);
    const app = createApp(store);
    const now = Math.floor(Date.now() / 1000);
    const latencies: number[] = [];

    for (let i = 0; i < TERMINALS; i += 1) {
      const device = store.devices.get(`load-dev-${i}`)!;
      const body = {
        eaTime: "2026-12-10T17:40:12.000Z",
        account: { login: device.login, equity: 10000 + i, balance: 10000 },
        guard: { state: "OK" },
        metals: [
          { metal: "XAU", state: "IDLE" },
          { metal: "XAG", state: "IDLE" },
        ],
      };
      const raw = JSON.stringify(body);
      // Stay inside the 300s skew window for every terminal.
      const timestamp = String(now);
      const started = performance.now();
      const response = await app.inject({
        method: "POST",
        url: "/v1/ea/heartbeat",
        headers: {
          "content-type": "application/json",
          "x-device-id": device.id,
          "x-timestamp": timestamp,
          "x-signature": requestMac(device.secret, timestamp, "POST", "/v1/ea/heartbeat", raw),
        },
        payload: raw,
      });
      latencies.push(performance.now() - started);
      if (response.statusCode !== 200) {
        throw new Error(`heartbeat ${i} failed: ${response.statusCode} ${response.body}`);
      }
    }

    const p95 = percentile(latencies, 0.95);
    const p50 = percentile(latencies, 0.5);
    // eslint-disable-next-line no-console
    console.info(`[load] terminals=${TERMINALS} p50=${p50.toFixed(2)}ms p95=${p95.toFixed(2)}ms`);
    expect(p95).toBeLessThan(P95_BUDGET_MS);
    await app.close();
  }, 120_000);
});
