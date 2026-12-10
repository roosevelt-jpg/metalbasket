import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createApp } from "../../apps/ingest/src/app.js";
import { requestMac as ingestMac } from "../../apps/ingest/src/sign.js";
import { memoryStore } from "../../apps/ingest/src/store.js";
import { MetalLinkSim, requestMac, sha256Hex } from "./metallink.js";

function injectFetch(app: ReturnType<typeof createApp>): typeof fetch {
  return (async (input, init) => {
    const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(href);
    const headers = new Headers(init?.headers);
    const payload = typeof init?.body === "string" ? init.body : undefined;
    const headerRecord: Record<string, string> = {};
    headers.forEach((value, key) => {
      headerRecord[key] = value;
    });
    const response = await app.inject({
      method: (init?.method ?? "GET") as "GET" | "POST",
      url: url.pathname,
      headers: headerRecord,
      payload,
    });
    return new Response(response.body, {
      status: response.statusCode,
      headers: response.headers as Record<string, string>,
    });
  }) as typeof fetch;
}

describe("MetalLink protocol sim", () => {
  it("matches ingest request MAC", () => {
    const body = "{\"ok\":true}";
    const ts = "1700000000";
    expect(requestMac("secret", ts, "POST", "/v1/ea/heartbeat", body)).toBe(
      ingestMac("secret", ts, "POST", "/v1/ea/heartbeat", body),
    );
    expect(sha256Hex(body)).toHaveLength(64);
  });

  it("pairs, heartbeats, writes inbox, ships events, and backs off on failure", async () => {
    const root = mkdtempSync(join(tmpdir(), "mb-link-"));
    const store = memoryStore({
      pairing: {
        id: "dev-sim-1",
        tradingAccountId: "acct-sim",
        secret: "",
        status: "PENDING",
        login: "51234567",
        server: "PUPrime-Demo",
        code: "PAIR-SIM-9",
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    const app = createApp(store);
    const link = new MetalLinkSim(
      "http://ingest.test",
      { root, login: "51234567", magic: "920001" },
      { heartbeatSeconds: 10, fetchImpl: injectFetch(app) },
    );

    await link.pair({
      pairingCode: "PAIR-SIM-9",
      mt5Login: "51234567",
      mt5Server: "PUPrime-Demo",
      accountType: "DEMO",
    });
    expect(link.deviceId).toBe("dev-sim-1");
    expect(link.deviceSecret).toHaveLength(64);

    const stateDir = join(root, "MetalBasket", "51234567", "920001");
    mkdirSync(stateDir, { recursive: true });
    writeFileSync(
      join(stateDir, "state.json"),
      JSON.stringify({
        eaTime: new Date().toISOString(),
        account: { login: "51234567", equity: 10184.2, balance: 10141.6 },
        guard: { state: "OK" },
        metals: [
          { metal: "XAU", state: "MANAGING" },
          { metal: "XAG", state: "COOLDOWN" },
        ],
      }),
    );

    const beat = await link.heartbeat();
    expect(beat.ok).toBe(true);
    expect(beat.status).toBe(200);
    const inbox = readFileSync(join(stateDir, "inbox.json"), "utf8");
    expect(inbox).toContain("signature");
    expect(inbox).toContain("lease");
    expect(store.heartbeats).toHaveLength(1);

    link.appendEvent({
      eventId: "evt-sim-1",
      seq: 1,
      type: "BASKET_OPENED",
      eaTime: new Date().toISOString(),
      data: { sample: true },
    });
    const shipped = await link.shipEvents();
    expect(shipped.ok).toBe(true);
    expect(shipped.acceptedThroughSeq).toBe(1);
    expect(store.events).toHaveLength(1);

    link.deviceSecret = "dead".repeat(16);
    const failed = await link.heartbeat();
    expect(failed.ok).toBe(false);
    expect(link.backoffSeconds).toBeGreaterThanOrEqual(20);

    await app.close();
  });
});
