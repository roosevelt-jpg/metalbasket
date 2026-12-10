"use client";

import { cn } from "./cn.js";

export type PnlCalendarDay = {
  date: string;
  day: number;
  netPnl: number | null;
  sampleData?: boolean;
};

export function PnlCalendar({
  year,
  month,
  days,
  sampleData,
  totals,
}: {
  year: number;
  month: number;
  days: PnlCalendarDay[];
  sampleData?: boolean;
  totals: { netPnl: number; daysTraded: number };
}) {
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const blanks = Array.from({ length: firstWeekday }, (_, i) => i);
  const monthLabel = new Date(Date.UTC(year, month - 1, 1)).toLocaleString("en", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <section className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-medium">Daily P&amp;L calendar</h2>
        <p className="text-sm text-[var(--text-muted)]">
          {monthLabel} · {totals.daysTraded} days ·{" "}
          <span className={totals.netPnl >= 0 ? "text-[var(--profit,#3f8f6b)]" : "text-[var(--loss,#b42318)]"}>
            {totals.netPnl >= 0 ? "+" : ""}
            {totals.netPnl.toFixed(2)}
          </span>
        </p>
      </div>
      {sampleData ? (
        <p className="mt-2 text-xs text-[var(--text-muted)]">Sample data. Hypothetical. Not a performance claim.</p>
      ) : null}
      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {blanks.map((b) => (
          <div key={`b-${b}`} className="min-h-14 rounded-md bg-transparent" />
        ))}
        {days.map((day) => {
          const pnl = day.netPnl;
          const tone =
            pnl == null
              ? "border-[var(--border)] text-[var(--text-muted)]"
              : pnl > 0
                ? "border-emerald-800/40 bg-emerald-950/20 text-emerald-200"
                : pnl < 0
                  ? "border-rose-800/40 bg-rose-950/20 text-rose-200"
                  : "border-[var(--border)] text-[var(--text-muted)]";
          return (
            <div
              key={day.date}
              className={cn("min-h-14 rounded-md border px-1 py-1 text-left", tone)}
              title={pnl == null ? "No bot day" : `${day.date}: ${pnl.toFixed(2)}`}
            >
              <div className="text-[11px] opacity-80">{day.day}</div>
              <div className="mt-1 text-xs font-medium tabular-nums">
                {pnl == null ? "—" : `${pnl >= 0 ? "+" : ""}${pnl.toFixed(0)}`}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
