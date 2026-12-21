import { timingSafeEqual } from "node:crypto";
import type { FastifyRequest } from "fastify";

/**
 * Agent auth: production uses mutual TLS (verified peer certificate CN = host name).
 * Local/scaffold: ORCHESTRATOR_AGENT_TOKEN + x-agent-host header.
 * Caller-set certificate headers are ignored. Missing configuration fails closed.
 */
export type AgentIdentity = {
  hostName: string;
  via: "mtls" | "token";
};

type PeerCertSocket = {
  authorized?: boolean;
  getPeerCertificate?: () => { subject?: { CN?: string | string[] } };
};

function headerValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0]?.trim() ?? "";
  return value?.trim() ?? "";
}

function tokensEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function tlsPeerHostName(request: FastifyRequest): string | null {
  const socket = request.raw.socket as PeerCertSocket | undefined;
  if (!socket || typeof socket.getPeerCertificate !== "function") return null;
  if (socket.authorized !== true) return null;
  const subjectCn = socket.getPeerCertificate()?.subject?.CN;
  const cn = Array.isArray(subjectCn) ? subjectCn[0] : subjectCn;
  const hostName = cn?.trim() ?? "";
  return hostName.length > 0 ? hostName : null;
}

export function resolveAgentIdentity(request: FastifyRequest): AgentIdentity | null {
  const mtlsHost = tlsPeerHostName(request);
  if (mtlsHost) {
    return { hostName: mtlsHost, via: "mtls" };
  }

  const expected = process.env.ORCHESTRATOR_AGENT_TOKEN?.trim() ?? "";
  if (!expected) {
    return null;
  }

  const token = headerValue(request.headers["x-agent-token"]);
  const hostName = headerValue(request.headers["x-agent-host"]);
  if (token && hostName && tokensEqual(token, expected)) {
    return { hostName, via: "token" };
  }
  return null;
}
