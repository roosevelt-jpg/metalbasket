import { isMaintenanceMode, allowedDuringMaintenance } from "@/lib/maintenance";
import Link from "next/link";
import type { ReactNode } from "react";

export async function MaintenanceGate({
  pathname,
  children,
}: {
  pathname: string;
  children: ReactNode;
}) {
  if (!(await isMaintenanceMode()) || allowedDuringMaintenance(pathname)) {
    return children;
  }
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center px-6 py-16">
      <p className="text-sm text-[var(--gold)]">Maintenance</p>
      <h1 className="mt-2 text-3xl font-semibold">Website temporarily unavailable</h1>
      <p className="mt-3 text-[var(--text-muted)]">
        MetalBasket web is in maintenance mode. Expert Advisors on your own MT5 terminal keep trading and
        protecting positions on their own.
      </p>
      <Link className="mt-8 text-sm" href="/support">
        Contact support
      </Link>
    </main>
  );
}
