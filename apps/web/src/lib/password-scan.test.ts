import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(process.cwd(), "src");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(tsx|ts|jsx|js)$/.test(name)) out.push(path);
  }
  return out;
}

describe("no MT5 password fields", () => {
  it("does not render a password input outside auth magic-link flows", () => {
    const offenders: string[] = [];
    for (const file of walk(ROOT)) {
      const text = readFileSync(file, "utf8");
      if (/type\s*=\s*["']password["']/i.test(text) || /type=\{["']password["']\}/i.test(text)) {
        offenders.push(file.replace(ROOT + "/", ""));
      }
      if (/name\s*=\s*["'](?:mt5)?password["']/i.test(text) || /name\s*=\s*["']investorPassword["']/i.test(text)) {
        offenders.push(file.replace(ROOT + "/", ""));
      }
    }
    expect(offenders).toEqual([]);
  });
});
