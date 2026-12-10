import axe from "axe-core";

/** Rules that need a real browser layout engine; skipped in jsdom CI. */
const JSDOM_SKIP_RULES = ["color-contrast", "link-in-text-block"] as const;

export type AxePage = {
  id: string;
  html: string;
};

/**
 * Run axe against an HTML fragment mounted into the current jsdom document.
 * Call from tests with `/** @vitest-environment jsdom *\/`.
 */
export async function runAxeOnHtml(html: string): Promise<axe.AxeResults> {
  document.documentElement.lang = "en";
  if (!document.title) document.title = "MetalBasket";
  document.body.innerHTML = html;

  axe.reset();
  axe.configure({
    rules: JSDOM_SKIP_RULES.map((id) => ({ id, enabled: false })),
  });
  return axe.run(document, {
    resultTypes: ["violations"],
    runOnly: {
      type: "tag",
      values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"],
    },
  });
}

export function formatViolations(pageId: string, results: axe.AxeResults): string {
  if (results.violations.length === 0) return "";
  return results.violations
    .map((v) => {
      const nodes = v.nodes
        .slice(0, 5)
        .map((n) => `    - ${n.target.join(" ")} :: ${(n.failureSummary ?? "").replace(/\n/g, " ")}`)
        .join("\n");
      return `[${pageId}] ${v.id} (${v.impact}): ${v.help}\n${nodes}`;
    })
    .join("\n\n");
}
