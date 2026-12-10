import { mkdir, rm, writeFile, readFile, access } from "node:fs/promises";
import { dirname, join } from "node:path";

/**
 * Ephemeral MT5 /portable config ini.
 * Password lives only in this short-lived file (+ agent memory).
 * Deleted after first connected signal or TTL (default 120s).
 */
export function buildEphemeralIni(input: {
  login: string;
  password: string;
  server: string;
  goldSymbol?: string;
  presetName?: string;
}): string {
  const gold = input.goldSymbol ?? "XAUUSD";
  const preset = input.presetName ?? "Balanced";
  return [
    "[Common]",
    `Login=${input.login}`,
    `Password=${input.password}`,
    `Server=${input.server}`,
    "KeepPrivate=1",
    "",
    "[StartUp]",
    `Expert=MetalBasket`,
    `Symbol=${gold}`,
    "Period=M5",
    `ExpertParameters=${preset}.set`,
    "Expert=MetalLink",
    "",
  ].join("\n");
}

export async function writeEphemeralIni(path: string, contents: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, contents, { encoding: "utf8", mode: 0o600 });
}

export async function deleteEphemeralIni(path: string): Promise<boolean> {
  try {
    await access(path);
  } catch {
    return false;
  }
  // Overwrite then unlink so residual password bytes are less likely on disk.
  const wiped = Buffer.alloc(4096, 0);
  await writeFile(path, wiped);
  await rm(path, { force: true });
  return true;
}

export async function iniContainsPassword(path: string, password: string): Promise<boolean> {
  try {
    const text = await readFile(path, "utf8");
    return text.includes(password);
  } catch {
    return false;
  }
}

export function iniPathForInstance(instanceDir: string): string {
  return join(instanceDir, "config", "login.ini");
}
