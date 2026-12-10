import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../../../../");

describe("session 18 launch docs", () => {
  it("ships forward test, launch gate and legal review briefs", () => {
    for (const name of ["FORWARD_TEST.md", "LAUNCH_GATE.md", "LEGAL_REVIEW.md", "OPERATIONS.md"]) {
      const path = resolve(root, "docs", name);
      expect(existsSync(path), path).toBe(true);
      const body = readFileSync(path, "utf8");
      expect(body).toMatch(/HOSTED_PLAN_ENABLED/);
    }
    const forward = readFileSync(resolve(root, "docs/FORWARD_TEST.md"), "utf8");
    expect(forward).toMatch(/Sample · not live demo|Sample · Hypothetical/i);
    expect(forward).toMatch(/Blocked.*MetaEditor|MetaEditor compile/i);
    expect(existsSync(resolve(root, "docs/A11Y.md"))).toBe(true);
  });
});
