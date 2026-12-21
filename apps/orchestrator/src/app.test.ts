import { describe, expect, it } from "vitest";
import { createOrchestratorApp } from "./app.js";

describe("orchestrator health", () => {
  it("reports hosted plan off", async () => {
    const app = createOrchestratorApp();
    const response = await app.inject({ method: "GET", url: "/healthz" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ ok: true, hostedPlanEnabled: false });
    await app.close();
  });

  it("rejects unauthenticated agents", async () => {
    const app = createOrchestratorApp();
    const response = await app.inject({ method: "GET", url: "/v1/agent/jobs" });
    expect(response.statusCode).toBe(401);
    await app.close();
  });

  it("rejects a caller-set client-certificate header", async () => {
    const previous = process.env.ORCHESTRATOR_AGENT_TOKEN;
    process.env.ORCHESTRATOR_AGENT_TOKEN = "ci-only-agent-token-not-for-production";
    const app = createOrchestratorApp();
    const response = await app.inject({
      method: "GET",
      url: "/v1/agent/jobs",
      headers: { "x-client-cert-cn": "forged-host" },
    });
    expect(response.statusCode).toBe(401);
    expect(response.body).not.toContain("credentialEnvelope");
    await app.close();
    if (previous === undefined) delete process.env.ORCHESTRATOR_AGENT_TOKEN;
    else process.env.ORCHESTRATOR_AGENT_TOKEN = previous;
  });

  it("fails closed when the agent token is not configured", async () => {
    const previous = process.env.ORCHESTRATOR_AGENT_TOKEN;
    delete process.env.ORCHESTRATOR_AGENT_TOKEN;
    const app = createOrchestratorApp();
    const response = await app.inject({
      method: "GET",
      url: "/v1/agent/jobs",
      headers: {
        "x-agent-token": "anything",
        "x-agent-host": "local-host-1",
        "x-client-cert-cn": "local-host-1",
      },
    });
    expect(response.statusCode).toBe(401);
    await app.close();
    if (previous === undefined) delete process.env.ORCHESTRATOR_AGENT_TOKEN;
    else process.env.ORCHESTRATOR_AGENT_TOKEN = previous;
  });
});
