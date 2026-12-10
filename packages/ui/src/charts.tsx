"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";

export function EquityChart({
  data,
}: {
  data: { label: string; equity: number; pnl: number }[];
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid stroke="var(--border)" />
            <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} />
            <YAxis stroke="var(--text-muted)" fontSize={12} />
            <Line dataKey="equity" stroke="var(--gold)" dot={false} name="Equity" />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid stroke="var(--border)" />
            <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} />
            <YAxis stroke="var(--text-muted)" fontSize={12} />
            <Bar dataKey="pnl" fill="var(--silver)" name="Daily P&L" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
