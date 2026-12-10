import { describe, expect, it } from "vitest";
import { allow, resetRateLimits } from "./rate-limit";

describe("allow", () => {
  it("blocks after the window fills", () => {
    resetRateLimits();
    const key = `test:${Date.now()}`;
    expect(allow(key, 2, 60_000)).toBe(true);
    expect(allow(key, 2, 60_000)).toBe(true);
    expect(allow(key, 2, 60_000)).toBe(false);
  });
});
