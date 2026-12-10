/**
 * MetalLink protocol simulator (Session 9).
 * Mirrors Experts/MetalBasket/MetalLink.mq5 against the Fastify ingest API.
 * Does not talk to a broker and never handles MT5 passwords.
 */
import { createHash, createHmac } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync, appendFileSync } from "node:fs";
import { dirname, join } from "node:path";

export function sha256Hex(body: string): string {
  return createHash("sha256").update(body).digest("hex");
}

export function requestMac(secret: string, timestamp: string, method: string, path: string, body: string): string {
  return createHmac("sha256", secret)
    .update(`${timestamp}\n${method}\n${path}\n${sha256Hex(body)}`)
    .digest("hex");
}

export type MetalLinkFiles = {
  root: string;
  login: string;
  magic: string;
};

export function filePaths(files: MetalLinkFiles) {
  const base = join(files.root, "MetalBasket", files.login, files.magic);
  return {
    base,
    device: join(files.root, "MetalBasket", files.login, "device.json"),
    state: join(base, "state.json"),
    events: join(base, "events.jsonl"),
    inbox: join(base, "inbox.json"),
    archive: join(base, "events.archive.jsonl"),
  };
}

function writeAtomic(path: string, contents: string) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, contents, "utf8");
  renameSync(tmp, path);
}

export class MetalLinkSim {
  deviceId = "";
  deviceSecret = "";
  backoffSeconds: number;
  lastEventSeqSent = 0;
  private nextAllowedAt = 0;

  constructor(
    private readonly apiBaseUrl: string,
    private readonly files: MetalLinkFiles,
    private readonly opts: {
      heartbeatSeconds?: number;
      timeoutMs?: number;
      eaVersion?: string;
      linkVersion?: string;
      terminalBuild?: string;
      fetchImpl?: typeof fetch;
    } = {},
  ) {
    this.backoffSeconds = opts.heartbeatSeconds ?? 10;
    const paths = filePaths(files);
    if (existsSync(paths.device)) {
      const saved = JSON.parse(readFileSync(paths.device, "utf8")) as { deviceId: string; deviceSecret: string };
      this.deviceId = saved.deviceId;
      this.deviceSecret = saved.deviceSecret;
    }
  }

  private fetchFn() {
    return this.opts.fetchImpl ?? fetch;
  }

  async pair(input: {
    pairingCode: string;
    mt5Login: string;
    mt5Server: string;
    accountType: "DEMO" | "LIVE";
  }): Promise<void> {
    const body = JSON.stringify({
      pairingCode: input.pairingCode,
      mt5Login: input.mt5Login,
      mt5Server: input.mt5Server,
      accountType: input.accountType,
      eaVersion: this.opts.eaVersion ?? "2.0.0",
      linkVersion: this.opts.linkVersion ?? "2.0.0",
      terminalBuild: this.opts.terminalBuild ?? "4410",
    });
    const res = await this.fetchFn()(`${trimSlash(this.apiBaseUrl)}/v1/ea/pair`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    });
    if (!res.ok) throw new Error(`pair failed ${res.status}: ${await res.text()}`);
    const json = (await res.json()) as { deviceId: string; deviceSecret: string };
    this.deviceId = json.deviceId;
    this.deviceSecret = json.deviceSecret;
    writeAtomic(filePaths(this.files).device, JSON.stringify({
      deviceId: this.deviceId,
      deviceSecret: this.deviceSecret,
      login: input.mt5Login,
    }));
    this.backoffSeconds = this.opts.heartbeatSeconds ?? 10;
  }

  buildHeartbeatFallback(now = new Date()): string {
    return JSON.stringify({
      eaTime: now.toISOString(),
      account: {
        login: this.files.login,
        equity: 10184.2,
        balance: 10141.6,
      },
      guard: { state: "OK" },
      metals: [
        { metal: "XAU", state: "IDLE" },
        { metal: "XAG", state: "IDLE" },
      ],
    });
  }

  readStateOrFallback(now = new Date()): string {
    const path = filePaths(this.files).state;
    if (existsSync(path)) {
      const raw = readFileSync(path, "utf8");
      if (raw.includes('"eaTime"')) return raw;
    }
    return this.buildHeartbeatFallback(now);
  }

  private async signedPost(path: string, body: string): Promise<Response> {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = requestMac(this.deviceSecret, timestamp, "POST", path, body);
    return this.fetchFn()(`${trimSlash(this.apiBaseUrl)}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-device-id": this.deviceId,
        "x-timestamp": timestamp,
        "x-signature": signature,
      },
      body,
      signal: AbortSignal.timeout(this.opts.timeoutMs ?? 3000),
    });
  }

  async heartbeat(): Promise<{ ok: boolean; status: number; inbox?: string }> {
    // Skip only while recovering from a prior failure (exponential backoff).
    if (Date.now() < this.nextAllowedAt) return { ok: false, status: 0 };
    const body = this.readStateOrFallback();
    const res = await this.signedPost("/v1/ea/heartbeat", body);
    if (res.status === 429 || !res.ok) {
      this.scheduleBackoff();
      return { ok: false, status: res.status };
    }
    const inbox = await res.text();
    writeAtomic(filePaths(this.files).inbox, inbox);
    this.backoffSeconds = this.opts.heartbeatSeconds ?? 10;
    this.nextAllowedAt = 0;
    return { ok: true, status: res.status, inbox };
  }

  appendEvent(event: { eventId: string; seq: number; type: string; eaTime: string; data: unknown }) {
    const path = filePaths(this.files).events;
    mkdirSync(dirname(path), { recursive: true });
    appendFileSync(path, `${JSON.stringify(event)}\n`, "utf8");
  }

  async shipEvents(): Promise<{ ok: boolean; acceptedThroughSeq?: number }> {
    const path = filePaths(this.files).events;
    if (!existsSync(path)) return { ok: true };
    const lines = readFileSync(path, "utf8").split("\n").filter(Boolean);
    const pending = lines
      .map((line) => JSON.parse(line) as { seq: number; eventId: string; type: string; eaTime: string; data: unknown })
      .filter((event) => event.seq > this.lastEventSeqSent)
      .slice(0, 200);
    if (pending.length === 0) {
      this.rotateIfNeeded(lines.length, path);
      return { ok: true };
    }
    const body = JSON.stringify({ events: pending });
    const res = await this.signedPost("/v1/ea/events", body);
    if (!res.ok) {
      this.scheduleBackoff();
      return { ok: false };
    }
    const json = (await res.json()) as { acceptedThroughSeq: number };
    this.lastEventSeqSent = Math.max(...pending.map((event) => event.seq));
    this.rotateIfNeeded(lines.length, path);
    return { ok: true, acceptedThroughSeq: json.acceptedThroughSeq };
  }

  private rotateIfNeeded(lineCount: number, path: string) {
    if (lineCount <= 10_000) return;
    const archive = filePaths(this.files).archive;
    writeFileSync(archive, readFileSync(path));
    writeFileSync(path, "");
  }

  scheduleBackoff() {
    this.backoffSeconds = Math.min(this.backoffSeconds * 2, 300);
    this.nextAllowedAt = Date.now() + this.backoffSeconds * 1000;
  }
}

function trimSlash(url: string) {
  return url.replace(/\/+$/, "");
}
