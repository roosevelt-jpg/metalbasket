import type { FastifyRequest } from "fastify";

/**
 * Agent auth: production uses mutual TLS (peer certificate CN = host name).
 * Local/scaffold: ORCHESTRATOR_AGENT_TOKEN + x-agent-host header simulate the CN.
 */
export type AgentIdentity = {
  hostName: string;
  via: "mtls" | "token";
};

export function resolveAgentIdentity(request: FastifyRequest): AgentIdentity | null {
  const peerCn = (request.headers["x-client-cert-cn"] as string | undefined)?.trim();
  if (peerCn) {
    // Reverse-proxy / local TLS terminator would set this from the client cert.
    return { hostName: peerCn, via: "mtls" };
  }

  const token = (request.headers["x-agent-token"] as string | undefined)?.trim();
  const hostName = (request.headers["x-agent-host"] as string | undefined)?.trim();
  const expected = process.env.ORCHESTRATOR_AGENT_TOKEN;
  if (expected && token && hostName && token === expected) {
    return { hostName, via: "token" };
  }
  return null;
}
