import { mkdtemp, readFile, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildEphemeralIni,
  deleteEphemeralIni,
  iniContainsPassword,
  writeEphemeralIni,
} from "./ini.js";

const dirs: string[] = [];

afterEach(async () => {
  // cleanup left to OS temp; ini delete tests assert absence explicitly
  dirs.length = 0;
});

describe("ephemeral ini", () => {
  it("embeds login fields and deletes the password file", async () => {
    const dir = await mkdtemp(join(tmpdir(), "mb-ini-"));
    dirs.push(dir);
    const path = join(dir, "login.ini");
    const password = "SampleHostedPass!99";
    const contents = buildEphemeralIni({
      login: "51234567",
      password,
      server: "PUPrime-Demo",
    });
    expect(contents).toContain("Login=51234567");
    expect(contents).toContain(`Password=${password}`);
    expect(contents).toContain("Server=PUPrime-Demo");
    expect(contents).toContain("Expert=MetalBasket");

    await writeEphemeralIni(path, contents);
    expect(await iniContainsPassword(path, password)).toBe(true);

    const deleted = await deleteEphemeralIni(path);
    expect(deleted).toBe(true);
    await expect(access(path)).rejects.toThrow();
    await expect(readFile(path, "utf8")).rejects.toThrow();
  });
});
