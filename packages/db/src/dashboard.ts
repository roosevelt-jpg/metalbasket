import { linkState, overviewNotice, type LinkState, type OverviewNotice } from "@metalbasket/shared";
import type { Actor } from "./access.js";
import { tradingAccountScope } from "./access.js";
import { prisma } from "./index.js";

export type DashboardAccount = {
  id: string;
  login: string;
  server: string;
  accountType: string;
  referralStatus: string;
  sampleData: boolean;
  equity: string | null;
  balance: string | null;
  marginLevel: string | null;
  dailyPnl: string | null;
  drawdownPct: string | null;
  openRiskPct: string | null;
  guardState: string | null;
  goldState: string | null;
  silverState: string | null;
  lastSeenAt: string | null;
  link: LinkState;
  notice: OverviewNotice | null;
  eaVersion: string | null;
  linkVersion: string | null;
  terminalBuild: string | null;
  paired: boolean;
  openBasketPnl: string | null;
  positions: {
    id: string;
    symbol: string;
    direction: string;
    volume: string;
    openPrice: string;
    sl: string;
    profit: string;
    swap: string;
    basketCycleId: string | null;
    openedAt: string;
    sampleData: boolean;
  }[];
  recentBaskets: {
    cycleId: string;
    metal: string;
    direction: string;
    netPnl: string | null;
    closedAt: string | null;
    exitReason: string | null;
    sampleData: boolean;
  }[];
  chart: { label: string; equity: number; pnl: number }[];
};

export async function loadDashboard(actor: Actor, now = new Date()): Promise<DashboardAccount[]> {
  const fleet = await prisma.fleetControl.findUnique({ where: { id: "singleton" } });
  const accounts = await prisma.tradingAccount.findMany({
    where: tradingAccountScope(actor),
    orderBy: { createdAt: "asc" },
    include: {
      accountStatus: true,
      device: true,
      positions: { orderBy: { openedAt: "desc" } },
      baskets: { orderBy: { openedAt: "desc" }, take: 8 },
      dailyStats: { orderBy: { date: "desc" }, take: 30 },
    },
  });
  return accounts.map((account) => {
    const status = account.accountStatus;
    const lastSeen = status?.lastSeenAt ?? account.device?.lastSeenAt ?? null;
    const link = linkState(lastSeen, now);
    const openBasket = account.baskets.find((basket) => basket.closedAt === null);
    const sampleData = Boolean(
      status?.sampleData ||
        account.positions.some((position) => position.sampleData) ||
        account.baskets.some((basket) => basket.sampleData),
    );
    return {
      id: account.id,
      login: account.mt5Login,
      server: account.mt5Server,
      accountType: account.accountType,
      referralStatus: account.referralStatus,
      sampleData,
      equity: status?.equity?.toString() ?? null,
      balance: status?.balance?.toString() ?? null,
      marginLevel: status?.marginLevel?.toString() ?? null,
      dailyPnl: status?.dailyPnl?.toString() ?? null,
      drawdownPct: status?.drawdownPct?.toString() ?? null,
      openRiskPct: status?.openRiskPct?.toString() ?? null,
      guardState: status?.guardState ?? null,
      goldState: status?.goldState ?? null,
      silverState: status?.silverState ?? null,
      lastSeenAt: lastSeen?.toISOString() ?? null,
      link,
      notice: overviewNotice({
        lastSeenAt: lastSeen,
        guardState: status?.guardState ?? null,
        fleetPaused: Boolean(fleet?.killSwitchActive),
        entriesPaused: status?.guardState === "PAUSED",
        now,
      }),
      eaVersion: account.device?.eaVersion ?? null,
      linkVersion: account.device?.linkVersion ?? null,
      terminalBuild: account.device?.terminalBuild ?? null,
      paired: account.device?.status === "PAIRED",
      openBasketPnl: openBasket?.netPnl?.toString() ?? null,
      positions: account.positions.map((position) => ({
        id: position.positionId,
        symbol: position.symbol,
        direction: position.direction,
        volume: position.volume.toString(),
        openPrice: position.openPrice.toString(),
        sl: position.sl.toString(),
        profit: position.profit.toString(),
        swap: position.swap.toString(),
        basketCycleId: position.basketCycleId,
        openedAt: position.openedAt.toISOString(),
        sampleData: position.sampleData,
      })),
      recentBaskets: account.baskets.map((basket) => ({
        cycleId: basket.cycleId,
        metal: basket.metal,
        direction: basket.direction,
        netPnl: basket.netPnl?.toString() ?? null,
        closedAt: basket.closedAt?.toISOString() ?? null,
        exitReason: basket.exitReason,
        sampleData: basket.sampleData,
      })),
      chart: [...account.dailyStats].reverse().map((stat) => ({
        label: stat.date.toISOString().slice(0, 10),
        equity: Number(stat.endEquity),
        pnl: Number(stat.netPnl),
      })),
    };
  });
}

export async function loadOneAccount(actor: Actor, accountId: string, now = new Date()) {
  const rows = await loadDashboard(actor, now);
  return rows.find((row) => row.id === accountId) ?? null;
}
