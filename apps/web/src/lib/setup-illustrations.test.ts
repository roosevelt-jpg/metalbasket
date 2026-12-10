import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SETUP_ILLUSTRATION_ALT, illustrationAlt, illustrationSrc } from "../content/setup/illustrations.js";
import { SETUP_STEPS } from "../content/setup/steps.js";

describe("setup illustrations", () => {
  it("ships an SVG asset and alt text for every step illustration id", () => {
    const publicDir = join(process.cwd(), "public", "setup");
    const ids = SETUP_STEPS.flatMap((step) => step.illustrations);
    expect(ids).toHaveLength(19);
    for (const id of ids) {
      expect(SETUP_ILLUSTRATION_ALT[id], id).toBeTruthy();
      expect(illustrationAlt(id).length).toBeGreaterThan(10);
      expect(illustrationSrc(id)).toBe(`/setup/${id}.svg`);
      expect(existsSync(join(publicDir, `${id}.svg`)), id).toBe(true);
    }
  });
});
