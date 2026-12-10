import { auth } from "@/auth";
import { markRead, savePreference } from "@/server/support-actions";
import { NOTIFICATION_TYPES, prisma } from "@metalbasket/db";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { filter = "all" } = await searchParams;
  const rows = await prisma.notification.findMany({
    where: {
      userId: session.user.id,
      channel: "IN_APP",
      ...(filter === "unread" ? { readAt: null } : {}),
      ...(filter === "critical" ? { severity: "CRITICAL" } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const prefs = await prisma.notificationPreference.findMany({ where: { userId: session.user.id } });
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Notifications</h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">
        Live scalp alerts also go to Telegram once linked.{" "}
        <Link href="/app/telegram">Manage Telegram subscription</Link>
      </p>
      <div className="mt-3 flex gap-3 text-sm">
        <a href="/app/notifications">All</a>
        <a href="/app/notifications?filter=unread">Unread</a>
        <a href="/app/notifications?filter=critical">Critical</a>
        <form action={markRead}>
          <button className="underline" type="submit">Mark all read</button>
        </form>
      </div>
      {rows.length === 0 ? <p className="mt-6 text-sm">You are all caught up.</p> : null}
      <ul className="mt-4 space-y-2 text-sm">
        {rows.map((row) => (
          <li key={row.id} className="rounded-[10px] border border-[var(--border)] p-3">
            <p className="text-xs text-[var(--text-muted)]">{row.severity} · {row.createdAt.toISOString()}{row.type === "SAMPLE_SEEDED" ? " · Sample data" : ""}</p>
            <p className="font-medium">{row.title}</p>
            <p>{row.body}</p>
            {row.readAt ? null : (
              <form action={markRead} className="mt-2">
                <input type="hidden" name="id" value={row.id} />
                <button className="underline" type="submit">Mark read</button>
              </form>
            )}
          </li>
        ))}
      </ul>
      <h2 className="mt-8 font-semibold">Preferences</h2>
      <p className="mt-1 text-xs text-[var(--text-muted)]">Email is logged to the console. The dummy mail key is not used.</p>
      <ul className="mt-3 space-y-2 text-sm">
        {NOTIFICATION_TYPES.map((type) => {
          const pref = prefs.find((row) => row.type === type);
          const fallback = type === "BASKET_CLOSED" ? false : type !== "BACK_ONLINE" && type !== "ANNOUNCEMENT";
          const telegramDefault =
            type === "SIGNAL_SCORED" ||
            type === "BASKET_OPENED" ||
            type === "BASKET_CLOSED" ||
            type === "GUARD_TRIPPED" ||
            type === "HALTED" ||
            type === "POSITION_FILLED" ||
            type === "POSITION_ADDED" ||
            type === "ENTRY_BLOCKED" ||
            type === "ACCOUNT_OFFLINE" ||
            type === "INSTANCE_DEGRADED" ||
            type === "ANNOUNCEMENT";
          return (
            <li key={type}>
              <form action={savePreference} className="flex flex-wrap items-center gap-3">
                <input type="hidden" name="type" value={type} />
                <span className="w-48">{type}</span>
                <label><input name="inApp" type="checkbox" defaultChecked={pref?.inApp ?? type !== "BASKET_CLOSED"} /> In-app</label>
                <label><input name="email" type="checkbox" defaultChecked={pref?.email ?? fallback} /> Email</label>
                <label><input name="telegram" type="checkbox" defaultChecked={pref?.telegram ?? telegramDefault} /> Telegram</label>
                <button className="min-h-11 rounded-md border border-[var(--border)] px-3" type="submit">Save</button>
              </form>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
