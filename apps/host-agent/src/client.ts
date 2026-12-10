import type { HostedEnvelopeColumns } from "@metalbasket/shared/kms";

export type AgentJob = {
  id: string;
  type: "PROVISION" | "RESTART" | "MOVE" | "DEPROVISION" | "UPDATE_PASSWORD";
  instanceId: string | null;
  tradingAccountId: string | null;
  mt5Login: string | null;
  mt5Server: string | null;
  folderPath: string | null;
  credentialEnvelope: HostedEnvelopeColumns | null;
};

export type OrchestratorClient = {
  heartbeat(payload: Record<string, unknown>): Promise<void>;
  pullJobs(): Promise<AgentJob[]>;
  reportResult(input: {
    jobId: string;
    status: "SUCCEEDED" | "FAILED";
    error?: string;
    instanceStatus?: string;
  }): Promise<void>;
  reportInstanceStatus(input: {
    instanceId: string;
    status: string;
    memoryMb?: number;
    lastRestartReason?: string;
  }): Promise<void>;
};

export function createHttpClient(input: {
  baseUrl: string;
  hostName: string;
  token: string;
  fetchImpl?: typeof fetch;
}): OrchestratorClient {
  const fetchFn = input.fetchImpl ?? fetch;
  const headers = {
    "content-type": "application/json",
    "x-agent-token": input.token,
    "x-agent-host": input.hostName,
  };

  async function req(method: string, path: string, body?: unknown) {
    const res = await fetchFn(`${input.baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`orchestrator ${method} ${path} → ${res.status}: ${text}`);
    }
    return res.json();
  }

  return {
    async heartbeat(payload) {
      await req("POST", "/v1/agent/heartbeat", payload);
    },
    async pullJobs() {
      const data = (await req("GET", "/v1/agent/jobs")) as { jobs: AgentJob[] };
      return data.jobs ?? [];
    },
    async reportResult(args) {
      await req("POST", `/v1/agent/jobs/${args.jobId}/result`, {
        status: args.status,
        error: args.error,
        instanceStatus: args.instanceStatus,
      });
    },
    async reportInstanceStatus(args) {
      await req("POST", `/v1/agent/instances/${args.instanceId}/status`, {
        status: args.status,
        memoryMb: args.memoryMb,
        lastRestartReason: args.lastRestartReason,
      });
    },
  };
}

/** Inject Fastify-style app for tests without a listening port. */
export function createInjectClient(input: {
  inject: (opts: {
    method: string;
    url: string;
    headers?: Record<string, string>;
    payload?: unknown;
  }) => Promise<{ statusCode: number; body: string; json: () => unknown }>;
  hostName: string;
  token: string;
}): OrchestratorClient {
  const headers = {
    "x-agent-token": input.token,
    "x-agent-host": input.hostName,
  };

  async function req(method: string, url: string, payload?: unknown) {
    const res = await input.inject({ method, url, headers, payload });
    if (res.statusCode >= 400) {
      throw new Error(`orchestrator ${method} ${url} → ${res.statusCode}: ${res.body}`);
    }
    return res.json();
  }

  return {
    async heartbeat(payload) {
      await req("POST", "/v1/agent/heartbeat", payload);
    },
    async pullJobs() {
      const data = (await req("GET", "/v1/agent/jobs")) as { jobs: AgentJob[] };
      return data.jobs ?? [];
    },
    async reportResult(args) {
      await req("POST", `/v1/agent/jobs/${args.jobId}/result`, {
        status: args.status,
        error: args.error,
        instanceStatus: args.instanceStatus,
      });
    },
    async reportInstanceStatus(args) {
      await req("POST", `/v1/agent/instances/${args.instanceId}/status`, {
        status: args.status,
        memoryMb: args.memoryMb,
        lastRestartReason: args.lastRestartReason,
      });
    },
  };
}
