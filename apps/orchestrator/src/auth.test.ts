import type { FastifyRequest } from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { resolveAgentIdentity } from "./auth.js";

function requestWith(input: {
  headers?: Record<string, string>;
  socket?: {
    authorized?: boolean;
    getPeerCertificate?: () => { subject?: { CN?: string } };
  };
}): FastifyRequest {
  return {
    headers: input.headers ?? {},
    raw: { socket: input.socket ?? {} },
  } as unknown as FastifyRequest;
}

describe("orchestrator agent identity", () => {
  const previous = process.env.ORCHESTRATOR_AGENT_TOKEN;

  afterEach(() => {
    if (previous === undefined) delete process.env.ORCHESTRATOR_AGENT_TOKEN;
    else process.env.ORCHESTRATOR_AGENT_TOKEN = previous;
  });

  it("ignores a self-set client-certificate header", () => {
    process.env.ORCHESTRATOR_AGENT_TOKEN = "ci-only-agent-token-not-for-production";
    expect(
      resolveAgentIdentity(
        requestWith({
          headers: { "x-client-cert-cn": "forged-host" },
        }),
      ),
    ).toBeNull();
  });

  it("fails closed when the token is not configured", () => {
    delete process.env.ORCHESTRATOR_AGENT_TOKEN;
    expect(
      resolveAgentIdentity(
        requestWith({
          headers: {
            "x-agent-token": "anything",
            "x-agent-host": "local-host-1",
          },
        }),
      ),
    ).toBeNull();
  });

  it("accepts a matching agent token", () => {
    process.env.ORCHESTRATOR_AGENT_TOKEN = "ci-only-agent-token-not-for-production";
    expect(
      resolveAgentIdentity(
        requestWith({
          headers: {
            "x-agent-token": "ci-only-agent-token-not-for-production",
            "x-agent-host": "local-host-1",
          },
        }),
      ),
    ).toEqual({ hostName: "local-host-1", via: "token" });
  });

  it("accepts a verified TLS peer certificate CN", () => {
    delete process.env.ORCHESTRATOR_AGENT_TOKEN;
    expect(
      resolveAgentIdentity(
        requestWith({
          headers: { "x-client-cert-cn": "forged-host" },
          socket: {
            authorized: true,
            getPeerCertificate: () => ({ subject: { CN: "mtls-host-1" } }),
          },
        }),
      ),
    ).toEqual({ hostName: "mtls-host-1", via: "mtls" });
  });

  it("rejects an unauthorized TLS peer even if a CN is present", () => {
    delete process.env.ORCHESTRATOR_AGENT_TOKEN;
    expect(
      resolveAgentIdentity(
        requestWith({
          socket: {
            authorized: false,
            getPeerCertificate: () => ({ subject: { CN: "mtls-host-1" } }),
          },
        }),
      ),
    ).toBeNull();
  });
});
