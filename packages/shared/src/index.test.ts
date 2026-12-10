import { describe, expect, it } from "vitest";
import { packageName } from "./index.js";

describe("shared package", () => {
  it("exports its name", () => {
    expect(packageName).toBe("@metalbasket/shared");
  });
});
