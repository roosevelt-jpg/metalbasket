import { disconnectHostedAction } from "@/server/hosted-actions";
import Link from "next/link";

export type HostedPanelProps = {
  accountId: string;
  plan: string;
  hostedPlanEnabled: boolean;
  credentialStored: boolean;
  instanceStatus: string | null;
  hostRegion: string | null;
  brokerPingMs: number | null;
  uptimeStartedAt: string | null;
  lastRestartReason: string | null;
  subscription: {
    status: string;
    priceUsd: string;
    currentPeriodEnd: string;
    graceEndsAt: string | null;
    method: string;
  } | null;
};

export function DeviceHostedPanel(props: HostedPanelProps) {
  return (
    <section className="mt-6 space-y-4 text-sm">
      <div>
        <p className="font-medium">Plan</p>
        <p className="text-[var(--text-muted)]">{props.plan === "HOSTED" ? "Hosted" : "Self-install"}</p>
      </div>
      {!props.hostedPlanEnabled ? (
        <p className="text-xs text-[var(--text-muted)]">
          Hosted plan is switched off (HOSTED_PLAN_ENABLED=false).{" "}
          <Link href={`/app/accounts/${props.accountId}/hosted`} className="underline">
            View hosted connect steps
          </Link>
        </p>
      ) : null}
      {props.instanceStatus ? (
        <div>
          <p className="font-medium">Instance</p>
          <p>
            {props.instanceStatus}
            {props.hostRegion ? ` · ${props.hostRegion}` : ""}
            {props.brokerPingMs != null ? ` · ping ${props.brokerPingMs} ms` : ""}
          </p>
          {props.uptimeStartedAt ? <p className="text-xs text-[var(--text-muted)]">Started {props.uptimeStartedAt}</p> : null}
          {props.lastRestartReason ? (
            <p className="text-xs text-[var(--text-muted)]">Last restart: {props.lastRestartReason}</p>
          ) : null}
        </div>
      ) : null}
      {props.subscription ? (
        <div>
          <p className="font-medium">Hosting billing</p>
          <p>
            ${props.subscription.priceUsd}/mo · {props.subscription.status} · {props.subscription.method}
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Period ends {props.subscription.currentPeriodEnd.slice(0, 10)}
            {props.subscription.graceEndsAt ? ` · grace until ${props.subscription.graceEndsAt.slice(0, 10)}` : ""}
          </p>
          <p className="mt-1">
            <Link href="/app/billing">Open billing</Link>
          </p>
        </div>
      ) : null}
      {props.credentialStored ? (
        <form action={disconnectHostedAction} className="space-y-2 rounded-[10px] border border-[var(--border)] p-3">
          <input type="hidden" name="accountId" value={props.accountId} />
          <p className="font-medium">Disconnect and delete my credentials</p>
          <p className="text-xs text-[var(--text-muted)]">Crypto-shreds the stored envelope. Change your MT5 master password at the broker afterwards.</p>
          <label className="block text-xs">
            Open bot positions
            <select name="openPositions" className="mt-1 block min-h-11 w-full rounded-[10px] border border-[var(--border)] bg-transparent px-3">
              <option value="WAIT_UNTIL_FLAT">Wait until flat</option>
              <option value="CLOSE_NOW">Close bot positions now</option>
            </select>
          </label>
          <button type="submit" className="min-h-11 rounded-[10px] border border-[var(--border)] px-4 text-sm">
            Disconnect
          </button>
        </form>
      ) : null}
    </section>
  );
}
