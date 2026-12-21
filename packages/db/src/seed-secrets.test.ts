import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const seedSource = readFileSync(resolve(process.cwd(), "src/seed.ts"), "utf8");
const repoRoot = resolve(process.cwd(), "../..");

describe("seed secrets", () => {
  it("reads demo secrets from the environment and never prints them", () => {
    expect(seedSource).toContain("SEED_ADMIN_TOTP_SECRET");
    expect(seedSource).toContain("SEED_DEVICE_SECRET");
    expect(seedSource).not.toMatch(/JBSWY3DPEHPK3PXP/);
    expect(seedSource).not.toMatch(/sample-device-secret-not-for-production/);
    expect(seedSource).not.toMatch(/console\.log\([^)]*TOTP/i);
    expect(seedSource).not.toMatch(/console\.log\([^)]*SECRET/i);
  });

  it("keeps dummy seed placeholders in .env.example only", () => {
    const example = readFileSync(resolve(repoRoot, ".env.example"), "utf8");
    expect(example).toMatch(/SEED_ADMIN_TOTP_SECRET=/);
    expect(example).toMatch(/SEED_DEVICE_SECRET=/);
    const readme = readFileSync(resolve(repoRoot, "README.md"), "utf8");
    expect(readme).not.toMatch(/JBSWY3DPEHPK3PXP/);
  });
});
