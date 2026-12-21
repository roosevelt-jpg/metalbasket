import { auth } from "@/auth";
import { AppShell, Banner } from "@metalbasket/ui";
import { prisma } from "@metalbasket/db";
import { redirect } from "next/navigation";
import { MarketTicker } from "@/components/market-ticker";

const items = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/verifications", label: "Verifications" },
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/servers", label: "Servers" },
  { href: "/admin/ib-imports", label: "IB imports" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/fleet", label: "Fleet" },
  { href: "/admin/performance", label: "Performance" },
  { href: "/admin/support", label: "Support" },
  { href: "/admin/announcements", label: "Announcements" },
  { href: "/admin/referral", label: "Referral" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/audit", label: "Audit log" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (session.user.role !== "ADMIN" && session.user.role !== "SUPPORT") redirect("/");
  const fleet = await prisma.fleetControl.findUnique({ where: { id: "singleton" } });
  const visible =
    session.user.role === "ADMIN"
      ? items
      : items.filter((item) => !["/admin/referral", "/admin/settings", "/admin/announcements"].includes(item.href));
  return (
    <AppShell items={visible} title="MetalBasket" badge="Admin" mobileItems={visible.slice(0, 5)}>
      {fleet?.killSwitchActive ? (
        <Banner tone="critical">Kill switch is on. New entries are paused for every terminal. Open positions keep their stops.</Banner>
      ) : null}
      <MarketTicker compact />
      {children}
    </AppShell>
  );
}
