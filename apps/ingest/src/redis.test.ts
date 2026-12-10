import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { redisSetOnce } from "./redis.js";
import { requestMac } from "./sign.js";
import { memoryStore } from "./store.js";

async function redisUp(): Promise<boolean> {
  try {
    const { execFile } = await import("node:child_process");
    const { promisify } = await import("node:util");
    const exec = promisify(execFile);
    const { stdout } = await exec("redis-cli", ["-h", "127.0.0.1", "ping"], { timeout: 2000 });
    return stdout.trim() === "PONG";
  } catch {
    return false;
  }
}

describe("redis replay protection", () => {
  it("SET NX returns true once then false", async () => {
    if (!(await redisUp())) return;
    const key = `test:replay:${Date.now()}:${Math.random().toString(16).slice(2)}`;
    expect(await redisSetOnce(key, 30)).toBe(true);
    expect(await redisSetOnce(key, 30)).toBe(false);
  });

  it("rejects a replayed heartbeat when redis is enabled", async () => {
    if (!(await redisUp())) return;
    const secret = "redis-fixture-secret";
    const deviceId = `dev-redis-fixed-${Date.now()}`;
    const store = memoryStore({
      device: {
        id: deviceId,
        tradingAccountId: "acct-redis",
        secret,
        status: "PAIRED",
        login: "51234567",
        server: "PUPrime-Demo",
      },
    });
    const app = createApp(store, { redis: true });
    const body = {
      eaTime: "2026-12-10T17:40:12.000Z",
      account: { login: "51234567", equity: 10184.2, balance: 10141.6 },
      guard: { state: "OK" },
      metals: [
        { metal: "XAU" as const, state: "MANAGING" },
        { metal: "XAG" as const, state: "COOLDOWN" },
      ],
    };
    const raw = JSON.stringify(body);
    const timestamp = String(Math.floor(Date.now() / 1000));
    const headers = {
      "content-type": "application/json",
      "x-device-id": deviceId,
      "x-timestamp": timestamp,
      "x-signature": requestMac(secret, timestamp, "POST", "/v1/ea/heartbeat", raw),
    };
    const first = await app.inject({ method: "POST", url: "/v1/ea/heartbeat", headers, payload: raw });
    expect(first.statusCode).toBe(200);
    const replay = await app.inject({ method: "POST", url: "/v1/ea/heartbeat", headers, payload: raw });
    expect(replay.statusCode).toBe(409);
    await app.close();
  });
});
