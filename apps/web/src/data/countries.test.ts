import { describe, expect, it } from "vitest";
import { COUNTRIES, COUNTRY_CODES } from "./countries";

describe("countries", () => {
  it("covers the ISO-3166-1 alpha-2 set used for blocked-country config", () => {
    expect(COUNTRIES.length).toBeGreaterThanOrEqual(240);
    expect(COUNTRY_CODES.has("AE")).toBe(true);
    expect(COUNTRY_CODES.has("US")).toBe(true);
    expect(new Set(COUNTRIES.map((c) => c.code)).size).toBe(COUNTRIES.length);
  });
});
