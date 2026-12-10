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
});
