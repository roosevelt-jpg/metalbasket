import { describe, expect, it } from "vitest";
import { REDACTED, scrubSentryEvent } from "@metalbasket/shared";

describe("web Sentry scrubbing", () => {
  it("keeps secrets out of a capture context payload", () => {
    const scrubbed = scrubSentryEvent({
      deviceSecret: "must-not-appear",
      "x-signature": "aabbcc",
      path: "/v1/ea/heartbeat",
    });
    expect(JSON.stringify(scrubbed)).not.toContain("must-not-appear");
    expect(JSON.stringify(scrubbed)).not.toContain("aabbcc");
    expect(scrubbed.deviceSecret).toBe(REDACTED);
    expect(scrubbed.path).toBe("/v1/ea/heartbeat");
  });
});
