import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";

describe("ingest health", () => {
  it("returns ok", async () => {
    const app = createApp();
    const response = await app.inject({ method: "GET", url: "/healthz" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ ok: true });
    await app.close();
  });
});
