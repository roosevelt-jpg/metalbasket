import { auth } from "@/auth";
import { createAnnouncement } from "@/server/support-actions";
import { prisma } from "@metalbasket/db";
import { redirect } from "next/navigation";

export default async function AnnouncementsPage() {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") redirect("/admin");
  const rows = await prisma.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 20 });
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Announcements</h1>
      <p className="mt-2 text-xs text-[var(--text-muted)]">Publishing sends an in-app notice. Optional email is written to the console, not to a live provider.</p>
      <form action={createAnnouncement} className="mt-4 max-w-xl space-y-3 text-sm">
        <input name="title" required placeholder="Title" className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
        <textarea name="body" required placeholder="Body" className="min-h-24 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3" />
        <label className="block">Severity
          <select name="severity" className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3">
            <option>INFO</option>
            <option>WARNING</option>
            <option>CRITICAL</option>
          </select>
        </label>
        <label className="block">Audience
          <select name="audience" className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-3">
            <option value="ALL">All</option>
            <option value="DEMO">Demo</option>
            <option value="LIVE">Live</option>
          </select>
        </label>
        <label><input name="email" type="checkbox" /> Also log an email</label>
        <button className="min-h-11 rounded-md bg-[var(--primary)] px-4 text-[var(--on-primary)]" type="submit">Publish</button>
      </form>
      <ul className="mt-6 space-y-2 text-sm">
        {rows.map((row) => (
          <li key={row.id} className="rounded-[10px] border border-[var(--border)] p-3">
            <p className="font-medium">{row.title}</p>
            <p className="text-xs text-[var(--text-muted)]">{row.audience} · {row.severity} · {row.startsAt.toISOString()}</p>
            <p className="mt-1">{row.body}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
