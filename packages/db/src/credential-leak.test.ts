import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "./index.js";

const REPO = join(process.cwd(), "../..");
const SAMPLE = "SampleHostedPass!99";

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next" || name === "dist" || name === ".git" || name === "coverage") {
      continue;
    }
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) walk(path, out);
    else if (/\.(ts|tsx|js|jsx|mjs|cjs|md|json|yml|yaml|sh|ps1|hcl)$/.test(name)) out.push(path);
  }
  return out;
}

describe("credential leak scan", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("keeps HOSTED_PLAN_ENABLED false", async () => {
    const setting = await prisma.appSetting.findUniqueOrThrow({ where: { key: "HOSTED_PLAN_ENABLED" } });
    expect(setting.value).toBe(false);
  });

  it("stores no plaintext sample password in HostedCredential columns", async () => {
    const rows = await prisma.hostedCredential.findMany({ take: 200 });
    for (const row of rows) {
      expect(row.ciphertext).not.toContain(SAMPLE);
      expect(row.wrappedDataKey).not.toContain(SAMPLE);
      expect(row.ciphertext.toLowerCase()).not.toContain("password=");
    }
  });

  it("limits sample password strings to test fixtures", () => {
    const offenders: string[] = [];
    for (const file of walk(REPO)) {
      const rel = file.replace(REPO + "/", "");
      if (/\.test\.[tj]sx?$/.test(rel) || /\/tests?\//.test(rel)) continue;
      if (rel.includes("credential-leak")) continue;
      const text = readFileSync(file, "utf8");
      if (text.includes(SAMPLE)) offenders.push(rel);
    }
    expect(offenders).toEqual([]);
  });
});
