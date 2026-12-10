import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { signEnvelope as ingestSign } from "../../apps/ingest/src/sign.js";
import {
  appendEvent,
  acknowledgeKillSwitch,
  applyPauseFromRunState,
  applyRemoteCommand,
  applyRemoteSettings,
  backendDownPolicy,
  dashboardText,
  licenseAllowsEntries,
  signEnvelope,
  verifyEnvelope,
  writeStateAtomic,
} from "./remote.js";

const secret = "fixture-device-secret-0123456789abcdef0123456789ab";

describe("RemoteConfig HMAC and versions", () => {
  it("accepts a good envelope and rejects bad signature / replay / out-of-bounds", () => {
    const body = {
      serverTime: "2026-12-10T17:40:12.000Z",
      lease: { expiresAt: "2026-12-13T17:40:12.000Z" },
      runState: { fleetPaused: false, accountPaused: false, metalPaused: { XAU: false, XAG: true } },
      settings: {
        version: 8,
        profile: "both_conservative",
        XAU: { MaxBasketRiskPct: 0.25 },
        account: { AccountDailyLossLimitPct: 1.5 },
      },
    };
    const signature = signEnvelope(secret, body);
    expect(signature).toBe(ingestSign(secret, body));
    expect(verifyEnvelope(secret, { ...body, signature })).toBe(true);
    expect(verifyEnvelope(secret, { ...body, signature: "deadbeef" })).toBe(false);

    const ok = applyRemoteSettings({
      secret,
      envelope: { ...body, signature },
      lastAppliedVersion: 7,
      flatGold: true,
      flatSilver: true,
    });
    expect(ok.ok).toBe(true);

    const replay = applyRemoteSettings({
      secret,
      envelope: { ...body, signature },
      lastAppliedVersion: 8,
      flatGold: true,
      flatSilver: true,
    });
    expect(replay).toEqual({ ok: false, reason: "REPLAY_VERSION" });

    const bad = {
      ...body,
      settings: { ...body.settings, version: 9, XAU: { MaxBasketRiskPct: 5.0 } },
    };
    const badSig = signEnvelope(secret, bad);
    const oob = applyRemoteSettings({
      secret,
      envelope: { ...bad, signature: badSig },
      lastAppliedVersion: 8,
      flatGold: true,
      flatSilver: true,
    });
    expect(oob.ok).toBe(false);
    if (!oob.ok) expect(oob.reason).toBe("OUT_OF_BOUNDS");

    const pause = applyPauseFromRunState(body.runState);
    expect(pause.silverPaused).toBe(true);
    expect(pause.goldPaused).toBe(false);

    const kill = applyPauseFromRunState({ fleetPaused: true, accountPaused: false, metalPaused: { XAU: false, XAG: false } });
    expect(kill.goldPaused).toBe(true);
    expect(kill.silverPaused).toBe(true);
  });

  it("acks a kill-switch transition once into events.jsonl", () => {
    const root = mkdtempSync(join(tmpdir(), "mb-kill-"));
    const first = acknowledgeKillSwitch({
      root,
      login: "51234567",
      magic: "920001",
      fleetPaused: true,
      previouslyPaused: false,
      eaTime: "2026-12-10T18:00:00.000Z",
      seq: 7,
    });
    expect(first).toEqual({ ack: true, eventType: "KILL_SWITCH_APPLIED" });
    const events = readFileSync(join(root, "MetalBasket", "51234567", "920001", "events.jsonl"), "utf8");
    expect(events).toContain("KILL_SWITCH_APPLIED");
    const replay = acknowledgeKillSwitch({
      root,
      login: "51234567",
      magic: "920001",
      fleetPaused: true,
      previouslyPaused: true,
      eaTime: "2026-12-10T18:01:00.000Z",
      seq: 8,
    });
    expect(replay.ack).toBe(false);
  });

  it("honours AllowRemoteStop and rejects replayed nonces / stale commands", () => {
    const used = new Set<string>();
    const now = Date.parse("2026-12-10T17:40:00Z");
    expect(
      applyRemoteCommand({
        allowRemoteStop: false,
        command: { nonce: "n1", type: "STOP_BASKET", scope: "XAG", expiresAt: now + 60_000 },
        nowMs: now,
        usedNonces: used,
      }).reason,
    ).toBe("REMOTE_STOP_DENIED");

    const first = applyRemoteCommand({
      allowRemoteStop: true,
      command: { nonce: "n2", type: "STOP_BASKET", scope: "XAG", expiresAt: now + 60_000 },
      nowMs: now,
      usedNonces: used,
    });
    expect(first.ok).toBe(true);
    expect(
      applyRemoteCommand({
        allowRemoteStop: true,
        command: { nonce: "n2", type: "STOP_BASKET", scope: "XAG", expiresAt: now + 60_000 },
        nowMs: now,
        usedNonces: used,
      }).reason,
    ).toBe("REPLAY_NONCE");
    expect(
      applyRemoteCommand({
        allowRemoteStop: true,
        command: { nonce: "n3", type: "STOP_BASKET", scope: "XAU", expiresAt: now - 1 },
        nowMs: now,
        usedNonces: used,
      }).reason,
    ).toBe("STALE_COMMAND");
  });
});

describe("License lease", () => {
  it("blocks entries after expiry but documents exits still allowed", () => {
    const now = Date.parse("2026-12-14T00:00:00Z");
    expect(licenseAllowsEntries({ expiresAt: Date.parse("2026-12-13T00:00:00Z"), reason: "" }, now)).toEqual({
      allow: false,
      reason: "LICENSE_EXPIRED",
    });
    expect(licenseAllowsEntries({ expiresAt: Date.parse("2026-12-15T00:00:00Z"), reason: "" }, now).allow).toBe(true);
    expect(licenseAllowsEntries({ expiresAt: null, reason: "" }, now, true).allow).toBe(true);
  });
});

describe("Telemetry files and backend-down", () => {
  it("writes state.json atomically and appends events.jsonl", () => {
    const root = mkdtempSync(join(tmpdir(), "mb-tel-"));
    writeStateAtomic(root, "51234567", "920001", {
      eaTime: new Date().toISOString(),
      guard: { state: "OK" },
      metals: [{ metal: "XAU", state: "IDLE" }],
    });
    appendEvent(root, "51234567", "920001", {
      eventId: "e1",
      seq: 1,
      type: "STATE_CHANGED",
      eaTime: new Date().toISOString(),
      data: { sample: true },
    });
    const state = JSON.parse(
      readFileSync(join(root, "MetalBasket", "51234567", "920001", "state.json"), "utf8"),
    );
    expect(state.guard.state).toBe("OK");
    const events = readFileSync(join(root, "MetalBasket", "51234567", "920001", "events.jsonl"), "utf8");
    expect(events).toContain("STATE_CHANGED");
  });

  it("keeps trading unchanged when the backend / inbox goes stale", () => {
    const now = Date.parse("2026-12-10T18:00:00Z");
    expect(backendDownPolicy({ lastInboxAt: now - 10_000, nowMs: now }).linkStatus).toBe("ONLINE");
    expect(backendDownPolicy({ lastInboxAt: now - 60_000, nowMs: now }).linkStatus).toBe("STALE");
    const offline = backendDownPolicy({ lastInboxAt: now - 10 * 60_000, nowMs: now });
    expect(offline.linkStatus).toBe("OFFLINE");
    expect(offline.tradingUnchanged).toBe(true);
  });
});

describe("Dashboard v2 text", () => {
  it("renders two metal columns and license / link status", () => {
    const text = dashboardText({
      goldState: "MANAGING",
      silverState: "IDLE",
      guardState: "OK",
      linkStatus: "ONLINE",
      licenseOk: true,
    });
    expect(text).toContain("Gold");
    expect(text).toContain("Silver");
    expect(text).toContain("Network cannot open trades");
  });
});
