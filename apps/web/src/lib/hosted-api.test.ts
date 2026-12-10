import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("hosted UX scaffolding", () => {
  it("keeps password inputs out of hosted pages while the plan is gated", () => {
    const files = [
      "app/app/accounts/[id]/hosted/page.tsx",
      "components/hosted/device-hosted-panel.tsx",
      "server/hosted-actions.ts",
      "app/api/accounts/[id]/hosted/route.ts",
    ];
    for (const rel of files) {
      const text = readFileSync(join(process.cwd(), "src", rel), "utf8");
      expect(text).not.toMatch(/type\s*=\s*["']password["']/i);
      expect(text).not.toMatch(/name\s*=\s*["'](?:mt5)?password["']/i);
    }
  });

  it("documents the flag gate on the connect API", () => {
    const route = readFileSync(
      join(process.cwd(), "src/app/api/accounts/[id]/hosted/route.ts"),
      "utf8",
    );
    expect(route).toContain("HOSTED_PLAN_ENABLED");
    expect(route).toContain("isHostedPlanEnabled");
    expect(route).toContain("connectHostedAccount");
    expect(route).toContain("disconnectHostedAccount");
  });
});
