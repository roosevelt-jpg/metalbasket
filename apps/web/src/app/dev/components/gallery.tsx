"use client";

import {
  AppShell,
  Banner,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  EquityChart,
  ErrorState,
  LinkHealth,
  MetalBadge,
  PnLText,
  RiskMeter,
  StatCard,
  StateBadge,
  Stepper,
  ToastProvider,
  useToast,
} from "@metalbasket/ui";
import type { ColumnDef } from "@tanstack/react-table";
import { useState } from "react";

const rows = [
  { id: "1", metal: "XAU", pnl: 18.4 },
  { id: "2", metal: "XAG", pnl: -8.4 },
];

const columns: ColumnDef<(typeof rows)[number]>[] = [
  { accessorKey: "metal", header: "Metal" },
  {
    accessorKey: "pnl",
    header: "P&L",
    cell: ({ getValue }) => <PnLText value={Number(getValue())} />,
  },
];

function GalleryBody() {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const toast = useToast();
  const chart = [
    { label: "Mon", equity: 10000, pnl: 12 },
    { label: "Tue", equity: 10040, pnl: -8 },
    { label: "Wed", equity: 10110, pnl: 22 },
  ];

  function applyTheme(next: "dark" | "light") {
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
  }

  return (
    <AppShell
      title="Component gallery"
      badge="Sample"
      items={[
        { href: "/dev/components", label: "Gallery" },
        { href: "/", label: "Home" },
      ]}
    >
      <div className="space-y-8 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">Design system</h1>
          <Button variant="secondary" size="sm" type="button" onClick={() => applyTheme(theme === "dark" ? "light" : "dark")}>
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </Button>
        </div>
        <section className="space-y-3">
          <h2 className="text-lg font-medium">Buttons</h2>
          <div className="flex flex-wrap gap-2">
            <Button type="button">Primary</Button>
            <Button variant="secondary" type="button">Secondary</Button>
            <Button variant="ghost" type="button">Ghost</Button>
            <Button variant="destructive" type="button" onClick={() => setOpen(true)}>
              Destructive
            </Button>
            <Button loading type="button">
              Saving
            </Button>
          </div>
        </section>
        <Banner tone="warning">Sample banner. New entries can be paused. Open positions keep their stops.</Banner>
        <div className="grid gap-3 md:grid-cols-3">
          <StatCard label="Equity" value="10,184.20" asOf="sample" />
          <StatCard label="Today" delta={42.6} value="sample" />
          <StatCard label="Loading" loading />
        </div>
        <div className="flex flex-wrap gap-3">
          <MetalBadge metal="XAU" symbol="XAUUSD" />
          <MetalBadge metal="XAG" symbol="XAGUSD" />
          <StateBadge state="MANAGING" />
          <StateBadge state="COOLDOWN" reason="next check in 4 min" />
          <StateBadge state="HALTED" />
          <LinkHealth lastSeenAt={new Date().toISOString()} />
          <LinkHealth lastSeenAt={new Date(Date.now() - 120_000).toISOString()} />
          <LinkHealth lastSeenAt={null} />
        </div>
        <RiskMeter label="Daily loss used" used={0.4} limit={1.5} />
        <Stepper
          current={1}
          steps={[
            { id: "a", label: "Open account" },
            { id: "b", label: "Submit login" },
            { id: "c", label: "Verification" },
          ]}
        />
        <DataTable data={rows} columns={columns} getRowId={(row) => row.id} />
        <EquityChart data={chart} />
        <EmptyState title="No open positions. The bot opens a basket when it sees a fresh signal." action={<Button type="button">Connect terminal</Button>} />
        <ErrorState message="The status request failed." referenceId="sample-err-1" onRetry={() => toast.push("info", "Retry requested")} />
        <Button type="button" variant="secondary" onClick={() => toast.push("success", "Saved")}>
          Show toast
        </Button>
        <ConfirmDialog
          open={open}
          onOpenChange={setOpen}
          title="Pause all new entries?"
          consequence="Open positions keep their stops and can still close. This does not place a trade."
          confirmLabel="Pause"
          destructive
          typeToConfirm="PAUSE"
          stepUpLabel="Sample step-up code"
          onConfirm={() => setOpen(false)}
        />
      </div>
    </AppShell>
  );
}

export function ComponentGallery() {
  return (
    <ToastProvider>
      <GalleryBody />
    </ToastProvider>
  );
}
