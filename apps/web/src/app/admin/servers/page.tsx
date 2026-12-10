import { listHostsForAdmin } from "@metalbasket/db";
import Link from "next/link";

export default async function ServersPage() {
  const data = await listHostsForAdmin();
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Servers</h1>
      <p className="mt-2 text-xs text-[var(--text-muted)]">
        HOSTED_PLAN_ENABLED={String(data.hostedPlanEnabled)}. No credential reveal and no trading UI actions on this page.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6 text-sm">
        <Kpi label="Hosts" value={String(data.kpis.hosts)} />
        <Kpi label="Capacity" value={String(data.kpis.totalCapacity)} />
        <Kpi label="Running" value={String(data.kpis.running)} />
        <Kpi label="Usage %" value={String(data.kpis.usagePct)} />
        <Kpi label="Degraded" value={String(data.kpis.degraded)} />
        <Kpi label="Avg ping" value={data.kpis.avgPing == null ? "—" : `${data.kpis.avgPing} ms`} />
      </div>
      {data.kpis.usagePct > 75 ? (
        <p className="mt-3 text-sm text-[var(--danger,#b42318)]">Capacity above 75%. Add a host (see Packer runbook).</p>
      ) : null}
      {data.hosts.length === 0 ? (
        <p className="mt-6 text-sm">
          Add your first host. Scaffold: <code className="text-xs">docs/HOST_AGENT.md</code> and <code className="text-xs">infra/packer/</code>.
        </p>
      ) : (
        <table className="mt-6 w-full text-left text-sm">
          <thead>
            <tr>
              <th>Name</th>
              <th>Region</th>
              <th>Status</th>
              <th>Instances</th>
              <th>CPU</th>
              <th>RAM</th>
              <th>Ping</th>
              <th>Agent</th>
            </tr>
          </thead>
          <tbody>
            {data.hosts.map((host) => (
              <tr key={host.id} className="border-t border-[var(--border)]">
                <td className="py-2">
                  <Link href={`/admin/servers/${host.id}`}>{host.name}</Link>
                </td>
                <td>{host.region}</td>
                <td>{host.status}</td>
                <td>
                  {host.instanceCount}/{host.capacity}
                </td>
                <td>{host.cpuPct ?? "—"}</td>
                <td>{host.ramPct ?? "—"}</td>
                <td>{host.brokerPingMs ?? "—"}</td>
                <td>{host.agentVersion ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[10px] border border-[var(--border)] p-3">
      <p className="text-xs text-[var(--text-muted)]">{label}</p>
      <p className="mt-1 text-lg font-medium">{value}</p>
    </div>
  );
}
