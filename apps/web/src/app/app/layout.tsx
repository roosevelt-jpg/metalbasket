import { auth } from "@/auth";
import { AppShell } from "@metalbasket/ui";
import { prisma } from "@metalbasket/db";
import { redirect } from "next/navigation";

const items = [
  { href: "/app", label: "Overview" },
  { href: "/app/accounts", label: "Accounts" },
  { href: "/app/positions", label: "Positions" },
  { href: "/app/history", label: "History" },
  { href: "/app/performance", label: "Performance" },
  { href: "/app/setup/guide", label: "Setup" },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const unread = await prisma.notification.count({
    where: { userId: session.user.id, readAt: null, channel: "IN_APP" },
  });
  return (
    <AppShell items={items} badge={unread > 0 ? `${unread} unread` : session.user.email ?? undefined} mobileItems={items.slice(0, 5)}>
      {children}
    </AppShell>
  );
}
