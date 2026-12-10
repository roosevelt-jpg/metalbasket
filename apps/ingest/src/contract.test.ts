import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { requestMac } from "./sign.js";
import { memoryStore, type Pairing } from "./store.js";

const secret = "fixture-device-secret";
const now = Math.floor(Date.now() / 1000);

function pairing(): Pairing {
  return {
    id: "dev-fixture",
    tradingAccountId: "acct-fixture",
    secret: "",
    status: "PENDING",
    login: "51234567",
    server: "PUPrime-Demo",
    code: "PAIR-FIXTURE",
    expiresAt: new Date(Date.now() + 60_000),
  };
}

const heartbeat = {
  eaTime: "2026-12-10T17:40:12.000Z",
  account: { login: "51234567", equity: 10184.2, balance: 10141.6 },
  guard: { state: "OK" },
  metals: [
    { metal: "XAU" as const, state: "MANAGING" },
    { metal: "XAG" as const, state: "COOLDOWN" },
  ],
};

describe("ea contract", () => {
  it("rejects a bad signature and a replay, and accepts one heartbeat", async () => {
    const store = memoryStore({
      device: {
        id: "dev-live",
        tradingAccountId: "acct",
        secret,
        status: "PAIRED",
        login: "51234567",
        server: "PUPrime-Demo",
      },
    });
    const app = createApp(store);
    const raw = JSON.stringify(heartbeat);
    const bad = await app.inject({
      method: "POST",
      url: "/v1/ea/heartbeat",
      headers: signed(raw, "wrong-secret", now),
      payload: raw,
    });
    expect(bad.statusCode).toBe(401);

    const ok = await app.inject({
      method: "POST",
      url: "/v1/ea/heartbeat",
      headers: signed(raw, secret, now),
      payload: raw,
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().signature).toMatch(/^[0-9a-f]{64}$/);
    expect(store.heartbeats).toHaveLength(1);

    const replay = await app.inject({
      method: "POST",
      url: "/v1/ea/heartbeat",
      headers: signed(raw, secret, now),
      payload: raw,
    });
    expect(replay.statusCode).toBe(409);
    expect(store.heartbeats).toHaveLength(1);

    const limited = await app.inject({
      method: "POST",
      url: "/v1/ea/heartbeat",
      headers: signed(raw, secret, now + 1),
      payload: raw,
    });
    expect(limited.statusCode).toBe(429);
    await app.close();
  });

  it("exchanges a pairing code once", async () => {
    const store = memoryStore({ pairing: pairing() });
    const app = createApp(store);
    const first = await app.inject({
      method: "POST",
      url: "/v1/ea/pair",
      payload: {
        pairingCode: "PAIR-FIXTURE",
        mt5Login: "51234567",
        mt5Server: "PUPrime-Demo",
        accountType: "DEMO",
        eaVersion: "2.0.0",
        linkVersion: "2.0.0",
        terminalBuild: "4410",
      },
    });
    expect(first.statusCode).toBe(200);
    expect(first.json().deviceSecret).toHaveLength(64);
    const second = await app.inject({
      method: "POST",
      url: "/v1/ea/pair",
      payload: {
        pairingCode: "PAIR-FIXTURE",
        mt5Login: "51234567",
        mt5Server: "PUPrime-Demo",
        accountType: "DEMO",
        eaVersion: "2.0.0",
        linkVersion: "2.0.0",
        terminalBuild: "4410",
      },
    });
    expect(second.statusCode).toBe(401);
    await app.close();
  });

  it("ignores a duplicate event id", async () => {
    const store = memoryStore({
      device: {
        id: "dev-events",
        tradingAccountId: "acct",
        secret,
        status: "PAIRED",
        login: "51234567",
        server: "PUPrime-Demo",
      },
    });
    const app = createApp(store);
    const body = {
      events: [
        { eventId: "evt-1", seq: 1, type: "BASKET_OPENED", eaTime: "2026-12-10T17:40:12.000Z", data: { sample: true } },
        { eventId: "evt-1", seq: 1, type: "BASKET_OPENED", eaTime: "2026-12-10T17:40:12.000Z", data: { sample: true } },
      ],
    };
    const raw = JSON.stringify(body);
    const response = await app.inject({
      method: "POST",
      url: "/v1/ea/events",
      headers: signed(raw, secret, now + 10),
      payload: raw,
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ acceptedThroughSeq: 1 });
    expect(store.events).toHaveLength(1);
    await app.close();
  });
});

function signed(raw: string, key: string, timestamp: number) {
  return {
    "content-type": "application/json",
    "x-device-id": raw.includes("evt-1") ? "dev-events" : "dev-live",
    "x-timestamp": String(timestamp),
    "x-signature": requestMac(key, String(timestamp), "POST", raw.includes("evt-1") ? "/v1/ea/events" : "/v1/ea/heartbeat", raw),
  };
}
