import { auth } from "@/auth";
import { AppShell, Banner } from "@metalbasket/ui";
import { detectOfflineAccounts, prisma } from "@metalbasket/db";
import { redirect } from "next/navigation";
import { MarketTicker } from "@/components/market-ticker";

const items = [
  { href: "/app", label: "Overview" },
  { href: "/app/accounts", label: "Accounts" },
  { href: "/app/positions", label: "Positions" },
  { href: "/app/notifications", label: "Notifications" },
  { href: "/app/telegram", label: "Telegram" },
  { href: "/app/support", label: "Support" },
  { href: "/app/history", label: "History" },
  { href: "/app/performance", label: "Performance" },
  { href: "/app/setup/guide", label: "Setup" },
  { href: "/app/billing", label: "Billing" },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  await detectOfflineAccounts();
  const [unread, announcements, accounts] = await Promise.all([
    prisma.notification.count({
      where: { userId: session.user.id, readAt: null, channel: "IN_APP" },
    }),
    prisma.announcement.findMany({
      where: { startsAt: { lte: new Date() }, OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] },
      orderBy: { startsAt: "desc" },
      take: 3,
    }),
    prisma.tradingAccount.findMany({ where: { userId: session.user.id }, select: { accountType: true } }),
  ]);
  const types = new Set(accounts.map((account) => account.accountType));
  const visible = announcements.filter((row) => row.audience === "ALL" || types.has(row.audience as "DEMO" | "LIVE"));
  return (
    <AppShell items={items} badge={unread > 0 ? `${unread} unread` : session.user.email ?? undefined} mobileItems={items.slice(0, 5)}>
      {visible.map((row) => (
        <Banner key={row.id} tone={row.severity === "CRITICAL" ? "critical" : row.severity === "WARNING" ? "warning" : "info"}>
          {row.title}. {row.body}
        </Banner>
      ))}
      <MarketTicker compact />
      {children}
    </AppShell>
  );
}
