import { describe, expect, it } from "vitest";
import { linkState, overviewNotice } from "./link.js";

const now = new Date("2026-12-10T18:00:00.000Z");

describe("linkState", () => {
  it("is online inside a minute, stale before five minutes, and offline after", () => {
    expect(linkState(new Date("2026-12-10T17:59:30.000Z"), now)).toBe("ONLINE");
    expect(linkState(new Date("2026-12-10T17:58:00.000Z"), now)).toBe("STALE");
    expect(linkState(new Date("2026-12-10T17:54:00.000Z"), now)).toBe("OFFLINE");
    expect(linkState(null, now)).toBe("OFFLINE");
  });
});

describe("overviewNotice", () => {
  it("greys an offline account and names the last seen time", () => {
    const notice = overviewNotice({
      lastSeenAt: new Date("2026-12-10T17:50:00.000Z"),
      guardState: "OK",
      fleetPaused: false,
      entriesPaused: false,
      now,
    });
    expect(notice?.grey).toBe(true);
    expect(notice?.text).toContain("Offline");
    expect(notice?.text).toContain("2026-12-10T17:50:00.000Z");
  });

  it("warns when the link is stale", () => {
    const notice = overviewNotice({
      lastSeenAt: new Date("2026-12-10T17:58:00.000Z"),
      guardState: "OK",
      fleetPaused: false,
      entriesPaused: false,
      now,
    });
    expect(notice?.text).toContain("stale");
    expect(notice?.grey).toBe(false);
  });

  it("shows the pause and kill-switch banners", () => {
    expect(
      overviewNotice({ lastSeenAt: now, guardState: "OK", fleetPaused: false, entriesPaused: true, now })?.text,
    ).toBe("New entries paused. Open positions keep their stops.");
    expect(
      overviewNotice({ lastSeenAt: now, guardState: "OK", fleetPaused: true, entriesPaused: false, now })?.tone,
    ).toBe("critical");
  });
});
