import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexSource = readFileSync(resolve(process.cwd(), "src/index.ts"), "utf8");

describe("database runtime config", () => {
  it("does not load a local .env file from the package entrypoint", () => {
    expect(indexSource).not.toMatch(/loadEnvFile/);
    expect(indexSource).not.toMatch(/new URL\(/);
    expect(indexSource).not.toMatch(/\.\.\/\.env/);
    expect(indexSource).toContain("process.env.NODE_ENV");
  });
});
