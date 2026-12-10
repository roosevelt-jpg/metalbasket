export type LinkState = "ONLINE" | "STALE" | "OFFLINE";

const STALE_MS = 60 * 1000;
const OFFLINE_MS = 5 * 60 * 1000;

export function linkState(lastSeenAt: Date | null, now = new Date()): LinkState {
  if (!lastSeenAt) return "OFFLINE";
  const age = now.getTime() - lastSeenAt.getTime();
  if (age < 0) return "OFFLINE";
  if (age < STALE_MS) return "ONLINE";
  if (age < OFFLINE_MS) return "STALE";
  return "OFFLINE";
}

export type OverviewNotice = {
  tone: "info" | "warning" | "critical";
  text: string;
  grey: boolean;
};

export function overviewNotice(input: {
  lastSeenAt: Date | null;
  guardState: string | null;
  fleetPaused: boolean;
  entriesPaused: boolean;
  now?: Date;
}): OverviewNotice | null {
  const now = input.now ?? new Date();
  if (input.fleetPaused) {
    return { tone: "critical", text: "An admin paused every bot. Open positions keep their stops.", grey: false };
  }
  const link = linkState(input.lastSeenAt, now);
  if (link === "OFFLINE") {
    const when = input.lastSeenAt ? input.lastSeenAt.toISOString() : "never";
    return {
      tone: "warning",
      text: `Offline. Last seen ${when}. Cards are greyed until the terminal connects.`,
      grey: true,
    };
  }
  if (link === "STALE") {
    return { tone: "warning", text: "The terminal is stale. Numbers may be a minute behind.", grey: false };
  }
  if (input.guardState === "HALTED" || input.guardState === "RECOVERY") {
    return {
      tone: "critical",
      text: `${input.guardState}. Reset on your MT5 chart. Reset is local only.`,
      grey: false,
    };
  }
  if (input.entriesPaused) {
    return { tone: "warning", text: "New entries paused. Open positions keep their stops.", grey: false };
  }
  return null;
}
