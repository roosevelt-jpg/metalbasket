/** @vitest-environment jsdom */
import { describe, expect, it } from "vitest";
import { KEY_PAGE_SHELLS } from "./key-page-shells.js";
import { formatViolations, runAxeOnHtml } from "./run-axe.js";

describe("axe CI on key page shells", () => {
  it("covers the SPEC key surfaces", () => {
    const ids = KEY_PAGE_SHELLS.map((p) => p.id);
    expect(ids).toEqual([
      "landing",
      "login",
      "signup",
      "faq",
      "maintenance",
      "risk-settings",
      "support",
      "legal-risk",
    ]);
  });

  for (const page of KEY_PAGE_SHELLS) {
    it(`${page.id} has no serious or critical axe violations`, async () => {
      const results = await runAxeOnHtml(page.html);
      const blocking = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical" || v.impact === "moderate",
      );
      expect(blocking, formatViolations(page.id, { ...results, violations: blocking })).toEqual([]);
    });
  }
});
