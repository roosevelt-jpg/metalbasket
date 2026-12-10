import { describe, expect, it } from "vitest";
import { clampToLayers } from "./bounds.js";

const bound = {
  param: "MaxBasketRiskPct",
  metal: "XAU" as const,
  min: 0.1,
  max: 0.5,
  defaultValue: 0.25,
  locked: false,
};

describe("clampToLayers", () => {
  it("keeps a user value inside the admin range and the hard limit", () => {
    expect(clampToLayers(0.3, bound)).toBe(0.3);
    expect(clampToLayers(0.9, bound)).toBe(0.5);
    expect(clampToLayers(2, { ...bound, max: 2 })).toBe(1);
  });

  it("uses the admin default when the parameter is locked", () => {
    expect(clampToLayers(0.4, { ...bound, locked: true })).toBe(0.25);
  });
});
