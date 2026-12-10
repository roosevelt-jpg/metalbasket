import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Lock,
  Minus,
  Pause,
  Radio,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn.js";

export function PnLText({
  value,
  currency = "USD",
  className,
}: {
  value: number;
  currency?: string;
  className?: string;
}) {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(value));
  return (
    <span
      className={cn(
        "tabular",
        value > 0 && "text-[var(--profit)]",
        value < 0 && "text-[var(--loss)]",
        value === 0 && "text-[var(--text-muted)]",
        className,
      )}
    >
      {sign}
      {formatted} {currency}
    </span>
  );
}

const stateCopy: Record<string, { label: string; icon: ReactNode }> = {
  IDLE: { label: "Running", icon: <Radio className="h-3.5 w-3.5" aria-hidden /> },
  MANAGING: { label: "Running", icon: <Radio className="h-3.5 w-3.5" aria-hidden /> },
  ENTERING: { label: "Running", icon: <Radio className="h-3.5 w-3.5" aria-hidden /> },
  COOLDOWN: { label: "Cooling down", icon: <Clock3 className="h-3.5 w-3.5" aria-hidden /> },
  NEWS_BLACKOUT: { label: "Standing aside", icon: <ShieldAlert className="h-3.5 w-3.5" aria-hidden /> },
  SESSION_CLOSED: { label: "Standing aside", icon: <ShieldAlert className="h-3.5 w-3.5" aria-hidden /> },
  ROLLOVER: { label: "Standing aside", icon: <ShieldAlert className="h-3.5 w-3.5" aria-hidden /> },
  PAUSED: { label: "Paused", icon: <Pause className="h-3.5 w-3.5" aria-hidden /> },
  DAILY_LOCK: { label: "Daily lock", icon: <Lock className="h-3.5 w-3.5" aria-hidden /> },
  RECOVERY: { label: "Recovery", icon: <RefreshCw className="h-3.5 w-3.5" aria-hidden /> },
  HALTED: { label: "Halted", icon: <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> },
  OFFLINE: { label: "Offline", icon: <Minus className="h-3.5 w-3.5" aria-hidden /> },
};

export function StateBadge({ state, reason }: { state: string; reason?: string | null }) {
  const item = stateCopy[state] ?? { label: state, icon: <Minus className="h-3.5 w-3.5" aria-hidden /> };
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-xs text-[var(--text)]">
      {item.icon}
      <span>{item.label}</span>
      {reason ? <span className="text-[var(--text-muted)]">: {reason}</span> : null}
    </span>
  );
}

export function MetalBadge({ metal, symbol }: { metal: "XAU" | "XAG"; symbol: string }) {
  const gold = metal === "XAU";
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <span
        className="h-2 w-2 rounded-full"
        style={{ background: gold ? "var(--gold)" : "var(--silver)" }}
        aria-hidden
      />
      <span>{gold ? "Gold" : "Silver"}</span>
      <span className="tabular text-[var(--text-muted)]">{symbol}</span>
    </span>
  );
}

export function LinkHealth({
  lastSeenAt,
  now = Date.now(),
}: {
  lastSeenAt: string | null;
  now?: number;
}) {
  if (!lastSeenAt) {
    return <HealthDot tone="loss" label="Offline" />;
  }
  const ageSec = Math.max(0, Math.round((now - new Date(lastSeenAt).getTime()) / 1000));
  if (ageSec < 60) return <HealthDot tone="profit" label="Live" />;
  if (ageSec < 300) {
    return <HealthDot tone="warning" label={`Last seen ${formatAge(ageSec)}`} />;
  }
  return <HealthDot tone="loss" label="Offline" />;
}

function formatAge(seconds: number) {
  if (seconds < 90) return `${seconds} sec ago`;
  const minutes = Math.round(seconds / 60);
  return `${minutes} min ago`;
}

function HealthDot({ tone, label }: { tone: "profit" | "warning" | "loss"; label: string }) {
  const color = tone === "profit" ? "var(--profit)" : tone === "warning" ? "var(--warning)" : "var(--loss)";
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <span className="h-2 w-2 rounded-full" style={{ background: color }} aria-hidden />
      {label}
    </span>
  );
}

export function RiskMeter({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number;
}) {
  const ratio = limit === 0 ? 0 : Math.min(1, used / limit);
  const pct = Math.round(ratio * 100);
  const tone = pct >= 90 ? "var(--loss)" : pct >= 70 ? "var(--warning)" : "var(--profit)";
  const word = pct >= 90 ? "Near limit" : pct >= 70 ? "Elevated" : "Within limit";
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-[var(--text-muted)]">
        <span>{label}</span>
        <span className="tabular text-[var(--text)]">
          {used} / {limit} · {word}
        </span>
      </div>
      <div className="h-2 rounded-full bg-[var(--border)]" role="meter" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${label} ${word}`}>
        <div className="h-2 rounded-full" style={{ width: `${pct}%`, background: tone }} />
      </div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  delta,
  asOf,
  loading,
}: {
  label: string;
  value?: string;
  delta?: number;
  asOf?: string;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-4" aria-busy>
        <div className="h-3 w-20 rounded bg-[var(--surface-2)]" />
        <div className="mt-3 h-7 w-28 rounded bg-[var(--surface-2)]" />
      </div>
    );
  }
  return (
    <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="text-xs text-[var(--text-muted)]">{label}</div>
      <div className="mt-1 text-2xl font-medium tabular">{value}</div>
      {typeof delta === "number" ? (
        <div className="mt-1 text-sm">
          <PnLText value={delta} />
        </div>
      ) : null}
      {asOf ? <div className="mt-2 text-xs text-[var(--text-muted)]">as of {asOf}</div> : null}
    </div>
  );
}

export function EmptyState({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-[10px] border border-dashed border-[var(--border)] px-6 py-10 text-center">
      <p className="text-sm text-[var(--text-muted)]">{title}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  message,
  referenceId,
  onRetry,
}: {
  message: string;
  referenceId: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-[10px] border border-[var(--loss)] bg-[var(--surface)] p-4" role="alert">
      <p className="text-sm">{message}</p>
      <p className="mt-1 text-xs text-[var(--text-muted)]">Reference {referenceId}</p>
      <div className="mt-3 flex gap-3 text-sm">
        {onRetry ? (
          <button type="button" className="text-[var(--primary)]" onClick={onRetry}>
            Retry
          </button>
        ) : null}
        <a className="text-[var(--primary)]" href="/support">
          Contact support
        </a>
      </div>
    </div>
  );
}

export function Banner({
  tone,
  children,
}: {
  tone: "info" | "warning" | "critical";
  children: ReactNode;
}) {
  const color = tone === "critical" ? "var(--loss)" : tone === "warning" ? "var(--warning)" : "var(--info)";
  return (
    <div className="flex items-start gap-2 border-b border-[var(--border)] px-4 py-2 text-sm" style={{ borderTop: `3px solid ${color}` }}>
      {tone === "info" ? <CheckCircle2 className="mt-0.5 h-4 w-4" aria-hidden /> : <AlertTriangle className="mt-0.5 h-4 w-4" aria-hidden />}
      <div>{children}</div>
    </div>
  );
}
