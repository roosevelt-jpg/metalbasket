import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["sim/**/*.test.ts"],
    // metallink + core
    fileParallelism: false,
  },
});
