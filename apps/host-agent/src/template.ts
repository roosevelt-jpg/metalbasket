import { cp, mkdir, rm, writeFile, access } from "node:fs/promises";
import { join } from "node:path";

/** Ensure a golden template directory exists (scaffold / sim). */
export async function ensureGoldenTemplate(goldenDir: string): Promise<void> {
  await mkdir(goldenDir, { recursive: true });
  const marker = join(goldenDir, "GOLDEN_TEMPLATE");
  try {
    await access(marker);
  } catch {
    await writeFile(
      marker,
      [
        "MetalBasket golden MT5 portable template (scaffold).",
        "Real image installs terminal64.exe /portable, MetalBasket.ex5, MetalLink.ex5,",
        "presets, Max bars in chart=5000, news/auto-update fixed.",
        "HOSTED_PLAN_ENABLED stays false until legal sign-off.",
        "",
      ].join("\n"),
      "utf8",
    );
    await mkdir(join(goldenDir, "MQL5", "Experts"), { recursive: true });
    await writeFile(join(goldenDir, "MQL5", "Experts", "MetalBasket.ex5.placeholder"), "scaffold\n");
    await writeFile(join(goldenDir, "MQL5", "Experts", "MetalLink.ex5.placeholder"), "scaffold\n");
    await mkdir(join(goldenDir, "MQL5", "Presets"), { recursive: true });
    await writeFile(join(goldenDir, "MQL5", "Presets", "Balanced.set"), "; scaffold preset\n");
  }
}

export async function materializeInstance(input: {
  goldenDir: string;
  instanceDir: string;
}): Promise<void> {
  await ensureGoldenTemplate(input.goldenDir);
  await rm(input.instanceDir, { recursive: true, force: true });
  await mkdir(input.instanceDir, { recursive: true });
  await cp(input.goldenDir, input.instanceDir, { recursive: true });
}

export async function destroyInstanceFolder(instanceDir: string): Promise<void> {
  await rm(instanceDir, { recursive: true, force: true });
}
