import { listHostsForAdmin, prisma, scheduleOrchestratorJob } from "@metalbasket/db";
import { auth } from "@/auth";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

async function restartInstanceAction(formData: FormData) {
  "use server";
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "ADMIN") redirect("/login");
  const instanceId = String(formData.get("instanceId") ?? "");
  const hostId = String(formData.get("hostId") ?? "");
  if (!instanceId) return;
  await scheduleOrchestratorJob({
    type: "RESTART",
    instanceId,
    hostId,
    createdById: session.user.id,
  });
  await prisma.auditLog.create({
    data: {
      actorId: session.user.id,
      actorRole: session.user.role,
      action: "HOST_INSTANCE_RESTART",
      targetType: "HostedInstance",
      targetId: instanceId,
    },
  });
  revalidatePath(`/admin/servers/${hostId}`);
}

export default async function HostDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (session.user.role !== "ADMIN") redirect("/admin");
  const { id } = await params;
  const { tab = "instances" } = await searchParams;
  const data = await listHostsForAdmin();
  const host = data.hosts.find((row) => row.id === id);
  if (!host) notFound();

  return (
    <main className="px-4 py-6">
      <p className="text-sm text-[var(--text-muted)]">
        <Link href="/admin/servers">← Servers</Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">{host.name}</h1>
      <p className="mt-1 text-sm text-[var(--text-muted)]">
        {host.region} · {host.status} · last seen {host.lastSeenAt ?? "never"}
      </p>
      <p className="mt-2 text-xs text-[var(--text-muted)]">
        Windows {host.windowsBuild ?? "—"} · MT5 {host.mt5Build ?? "—"} · agent {host.agentVersion ?? "—"}
      </p>
      <div className="mt-4 flex gap-3 text-sm">
        <Link href={`?tab=instances`} className={tab === "instances" ? "font-medium" : "text-[var(--text-muted)]"}>
          Instances
        </Link>
        <Link href={`?tab=jobs`} className={tab === "jobs" ? "font-medium" : "text-[var(--text-muted)]"}>
          Jobs
        </Link>
      </div>
      {tab === "jobs" ? (
        <ul className="mt-4 space-y-2 text-sm">
          {host.jobs.length === 0 ? <li>No jobs yet.</li> : null}
          {host.jobs.map((job) => (
            <li key={job.id} className="rounded-[10px] border border-[var(--border)] p-3">
              {job.type} · {job.status}
              {job.error ? ` · ${job.error}` : ""} · {job.createdAt}
            </li>
          ))}
        </ul>
      ) : (
        <ul className="mt-4 space-y-2 text-sm">
          {host.instances.length === 0 ? <li>No instances on this host.</li> : null}
          {host.instances.map((instance) => (
            <li key={instance.id} className="rounded-[10px] border border-[var(--border)] p-3">
              <p>
                {instance.email} · {instance.login} · {instance.status}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Restarts 24h {instance.restartsLast24h} · mem {instance.memoryMb ?? "—"} MB · started{" "}
                {instance.uptimeStartedAt ?? "—"}
              </p>
              <form action={restartInstanceAction} className="mt-2">
                <input type="hidden" name="instanceId" value={instance.id} />
                <input type="hidden" name="hostId" value={host.id} />
                <button type="submit" className="min-h-11 rounded-[10px] border border-[var(--border)] px-3 text-xs">
                  Restart terminal
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-xs text-[var(--text-muted)]">
        Drain / maintenance controls are scaffolded in the runbook. There is no action that opens a terminal trading UI or shows credentials.
      </p>
    </main>
  );
}
