import { describe, expect, it } from "vitest";
import { allowedDuringMaintenance } from "./maintenance";

describe("allowedDuringMaintenance", () => {
  it("keeps health, auth, admin and maintenance reachable", () => {
    expect(allowedDuringMaintenance("/maintenance")).toBe(true);
    expect(allowedDuringMaintenance("/api/healthz")).toBe(true);
    expect(allowedDuringMaintenance("/api/auth/signin")).toBe(true);
    expect(allowedDuringMaintenance("/admin")).toBe(true);
    expect(allowedDuringMaintenance("/login")).toBe(true);
    expect(allowedDuringMaintenance("/")).toBe(false);
    expect(allowedDuringMaintenance("/app")).toBe(false);
  });
});
