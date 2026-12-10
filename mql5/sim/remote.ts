/**
 * Session 12: RemoteConfig / License / Telemetry mirrors.
 * Envelope HMAC matches apps/ingest signEnvelope (canonical JSON).
 */
import { createHmac } from "node:crypto";
import { mkdirSync, writeFileSync, renameSync, appendFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { HARD } from "./core.js";

export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function signEnvelope(secret: string, envelope: Record<string, unknown>): string {
  return createHmac("sha256", secret).update(canonicalJson(envelope)).digest("hex");
}

export function verifyEnvelope(secret: string, envelopeWithSig: Record<string, unknown>): boolean {
  const { signature, ...rest } = envelopeWithSig;
  if (typeof signature !== "string" || !signature) return false;
  return signEnvelope(secret, rest) === signature;
}

export type LicenseState = {
  expiresAt: number | null;
  reason: string;
};

export function licenseAllowsEntries(lic: LicenseState, nowMs: number, tester = false): { allow: boolean; reason: string } {
  if (tester) return { allow: true, reason: "" };
  if (lic.expiresAt == null) return { allow: false, reason: "LICENSE_MISSING" };
  if (nowMs > lic.expiresAt) return { allow: false, reason: "LICENSE_EXPIRED" };
  return { allow: true, reason: "" };
}

export type RemoteSettingsDoc = {
  version: number;
  profile?: string;
  XAU?: { MaxBasketRiskPct?: number };
  XAG?: { MaxBasketRiskPct?: number };
  account?: { AccountDailyLossLimitPct?: number };
};

export type ApplySettingsResult =
  | { ok: true; applied: RemoteSettingsDoc; clamped: Record<string, number> }
  | { ok: false; reason: "BAD_SIGNATURE" | "REPLAY_VERSION" | "OUT_OF_BOUNDS"; detail?: string };

export function applyRemoteSettings(input: {
  secret: string;
  envelope: Record<string, unknown>;
  lastAppliedVersion: number;
  flatGold: boolean;
  flatSilver: boolean;
}): ApplySettingsResult {
  if (!verifyEnvelope(input.secret, input.envelope)) {
    return { ok: false, reason: "BAD_SIGNATURE" };
  }
  const settings = input.envelope.settings as RemoteSettingsDoc | undefined;
  if (!settings || typeof settings.version !== "number") {
    return { ok: false, reason: "BAD_SIGNATURE", detail: "missing settings" };
  }
  if (settings.version <= input.lastAppliedVersion) {
    return { ok: false, reason: "REPLAY_VERSION" };
  }

  const clamped: Record<string, number> = {};
  const next: RemoteSettingsDoc = { ...settings, XAU: { ...settings.XAU }, XAG: { ...settings.XAG }, account: { ...settings.account } };

  const check = (key: string, value: number | undefined, hard: number, mayApply: boolean) => {
    if (value == null) return true;
    if (value < 0 || value > hard) {
      clamped[key] = Math.min(hard, Math.max(0.05, value));
      return false;
    }
    if (mayApply) clamped[key] = value;
    return true;
  };

  let boundsOk = true;
  if (settings.XAU?.MaxBasketRiskPct != null) {
    if (!check("XAU.MaxBasketRiskPct", settings.XAU.MaxBasketRiskPct, HARD.MaxBasketRiskPct, input.flatGold)) {
      boundsOk = false;
      if (input.flatGold) next.XAU!.MaxBasketRiskPct = clamped["XAU.MaxBasketRiskPct"];
    } else if (!input.flatGold) {
      delete next.XAU!.MaxBasketRiskPct; // risk changes only when flat
    }
  }
  if (settings.XAG?.MaxBasketRiskPct != null) {
    if (!check("XAG.MaxBasketRiskPct", settings.XAG.MaxBasketRiskPct, HARD.MaxBasketRiskPct, input.flatSilver)) {
      boundsOk = false;
      if (input.flatSilver) next.XAG!.MaxBasketRiskPct = clamped["XAG.MaxBasketRiskPct"];
    } else if (!input.flatSilver) {
      delete next.XAG!.MaxBasketRiskPct;
    }
  }
  if (settings.account?.AccountDailyLossLimitPct != null) {
    if (
      !check(
        "account.AccountDailyLossLimitPct",
        settings.account.AccountDailyLossLimitPct,
        HARD.AccountDailyLossLimitPct,
        true,
      )
    ) {
      boundsOk = false;
      next.account!.AccountDailyLossLimitPct = clamped["account.AccountDailyLossLimitPct"];
    }
  }

  if (!boundsOk) {
    // Still apply clamped values when flat; report OUT_OF_BOUNDS so caller can log SETTINGS_REJECTED/APPLIED.
    return { ok: false, reason: "OUT_OF_BOUNDS", detail: Object.keys(clamped).join(",") };
  }
  return { ok: true, applied: next, clamped };
}

export function applyRemoteCommand(input: {
  allowRemoteStop: boolean;
  command: { nonce: string; type: string; scope: string; expiresAt: number } | null;
  nowMs: number;
  usedNonces: Set<string>;
}): { ok: boolean; reason: string; action?: string } {
  if (!input.command) return { ok: true, reason: "OK" };
  if (input.command.type === "STOP_BASKET" && !input.allowRemoteStop) {
    return { ok: false, reason: "REMOTE_STOP_DENIED" };
  }
  if (input.nowMs > input.command.expiresAt) return { ok: false, reason: "STALE_COMMAND" };
  if (input.usedNonces.has(input.command.nonce)) return { ok: false, reason: "REPLAY_NONCE" };
  input.usedNonces.add(input.command.nonce);
  return { ok: true, reason: "OK", action: `${input.command.type}:${input.command.scope}` };
}

export function applyPauseFromRunState(runState: {
  fleetPaused?: boolean;
  accountPaused?: boolean;
  metalPaused?: { XAU?: boolean; XAG?: boolean };
}): { goldPaused: boolean; silverPaused: boolean } {
  const all = Boolean(runState.fleetPaused || runState.accountPaused);
  return {
    goldPaused: all || Boolean(runState.metalPaused?.XAU),
    silverPaused: all || Boolean(runState.metalPaused?.XAG),
  };
}

/** Kill-switch / fleet pause ack written to events.jsonl after inbox apply (sim mirror of EA). */
export function acknowledgeKillSwitch(input: {
  root: string;
  login: string;
  magic: string;
  fleetPaused: boolean;
  previouslyPaused: boolean;
  eaTime: string;
  seq: number;
}): { ack: boolean; eventType: string | null } {
  if (!input.fleetPaused || input.previouslyPaused) {
    return { ack: false, eventType: null };
  }
  const event = {
    eventId: `kill-${input.seq}`,
    seq: input.seq,
    type: "KILL_SWITCH_APPLIED",
    eaTime: input.eaTime,
    data: { fleetPaused: true, entriesBlocked: true },
  };
  appendEvent(input.root, input.login, input.magic, event);
  return { ack: true, eventType: "KILL_SWITCH_APPLIED" };
}

/** Backend-down behaviour: stale inbox does not change local trading limits. */
export function backendDownPolicy(input: {
  lastInboxAt: number | null;
  nowMs: number;
  staleAfterMs?: number;
}): { linkStatus: "ONLINE" | "STALE" | "OFFLINE"; tradingUnchanged: true } {
  const staleAfter = input.staleAfterMs ?? 5 * 60_000;
  if (input.lastInboxAt == null) return { linkStatus: "OFFLINE", tradingUnchanged: true };
  const age = input.nowMs - input.lastInboxAt;
  if (age <= 30_000) return { linkStatus: "ONLINE", tradingUnchanged: true };
  if (age <= staleAfter) return { linkStatus: "STALE", tradingUnchanged: true };
  return { linkStatus: "OFFLINE", tradingUnchanged: true };
}

export function writeStateAtomic(root: string, login: string, magic: string, state: unknown) {
  const path = join(root, "MetalBasket", login, magic, "state.json");
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, JSON.stringify(state));
  renameSync(tmp, path);
  return path;
}

export function appendEvent(root: string, login: string, magic: string, event: unknown) {
  const path = join(root, "MetalBasket", login, magic, "events.jsonl");
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, `${JSON.stringify(event)}\n`);
  return path;
}

export function readInbox(root: string, login: string, magic: string): string | null {
  const path = join(root, "MetalBasket", login, magic, "inbox.json");
  if (!existsSync(path)) return null;
  return readFileSync(path, "utf8");
}

export function dashboardText(input: {
  goldState: string;
  silverState: string;
  guardState: string;
  linkStatus: string;
  licenseOk: boolean;
}): string {
  return [
    "MetalBasket v2",
    `Guard ${input.guardState} | Link ${input.linkStatus}${input.licenseOk ? "" : " | LICENSE EXPIRED"}`,
    `---- Gold ----`,
    `State ${input.goldState}`,
    `---- Silver ----`,
    `State ${input.silverState}`,
    "Pause never disables protective exits. Network cannot open trades.",
  ].join("\n");
}
